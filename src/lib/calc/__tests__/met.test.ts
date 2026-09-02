import { describe, it, expect } from 'vitest';
import { calcCardioMet, calcCardioCalories, speedFromDuration, durationFromDistance } from '../met';
import { CARDIO_EXERCISES } from '@/data/exercises';
import type { CardioExercise } from '@/types';

const running = CARDIO_EXERCISES.find((e) => e.id === 'running')!;
const walking = CARDIO_EXERCISES.find((e) => e.id === 'walking')!;
const cycling = CARDIO_EXERCISES.find((e) => e.id === 'cycling')!;
const jumpRope = CARDIO_EXERCISES.find((e) => e.id === 'jump_rope')!;

describe('MET 模型', () => {
  it('跑步 8 km/h 平地 ≈ 8.6 MET（ACSM 公式）', () => {
    expect(calcCardioMet({ exercise: running, speedKmh: 8 })).toBeCloseTo(8.6, 1);
  });

  it('跑步 10 km/h 平地 ≈ 10.5 MET', () => {
    expect(calcCardioMet({ exercise: running, speedKmh: 10 })).toBeCloseTo(10.5, 1);
  });

  it('跑步带坡度时 MET 上升', () => {
    const flat = calcCardioMet({ exercise: running, speedKmh: 8, inclinePct: 0 });
    const hill = calcCardioMet({ exercise: running, speedKmh: 8, inclinePct: 5 });
    expect(hill).toBeGreaterThan(flat);
  });

  it('快走 5 km/h 平地 ≈ 3.4 MET', () => {
    expect(calcCardioMet({ exercise: walking, speedKmh: 5 })).toBeCloseTo(3.4, 1);
  });

  it('快走 8 km/h 过渡到接近跑步代谢（≈ 7.1 MET）', () => {
    const met = calcCardioMet({ exercise: walking, speedKmh: 8 });
    expect(met).toBeGreaterThan(6);
    expect(met).toBeLessThan(8);
  });

  it('爬坡带坡度显著高于平地步行', () => {
    const flat = calcCardioMet({ exercise: walking, speedKmh: 5, inclinePct: 0 });
    const up = calcCardioMet({ exercise: walking, speedKmh: 5, inclinePct: 10 });
    expect(up).toBeGreaterThan(flat * 1.4);
  });

  it('骑行按速度分档', () => {
    expect(calcCardioMet({ exercise: cycling, speedKmh: 15 })).toBe(4);
    expect(calcCardioMet({ exercise: cycling, speedKmh: 18 })).toBe(6);
    expect(calcCardioMet({ exercise: cycling, speedKmh: 21 })).toBe(8);
    expect(calcCardioMet({ exercise: cycling, speedKmh: 30 })).toBe(12);
  });

  it('固定 MET 运动（跳绳）返回基准值', () => {
    expect(calcCardioMet({ exercise: jumpRope })).toBe(11.8);
  });

  it('缺失速度时回退到 baseMet，不产生 NaN', () => {
    expect(calcCardioMet({ exercise: running, speedKmh: undefined })).toBe(9.8);
    expect(Number.isFinite(calcCardioMet({ exercise: cycling, speedKmh: 0 }))).toBe(true);
  });

  it('极端速度被 clamp 在 1–23 MET 之间', () => {
    const hi = calcCardioMet({ exercise: running, speedKmh: 999, inclinePct: 100 });
    expect(hi).toBeLessThanOrEqual(23);
    expect(hi).toBeGreaterThanOrEqual(1);
  });
});

describe('有氧热量（净 MET 口径）', () => {
  it('70kg 跑步 8km/h 30 分钟，净消耗 ≈ 267 kcal', () => {
    const r = calcCardioCalories({
      exercise: running,
      weightKg: 70,
      durationMin: 30,
      speedKmh: 8,
    });
    expect(r.netKcal).toBeGreaterThan(250);
    expect(r.netKcal).toBeLessThan(285);
  });

  it('净消耗 = 毛消耗 − 同期基础代谢，二者差值恰为 1 MET 部分', () => {
    const r = calcCardioCalories({
      exercise: running,
      weightKg: 70,
      durationMin: 60,
      speedKmh: 8,
    });
    // 1 MET × 70kg × 1h = 70 kcal
    expect(r.grossKcal - r.netKcal).toBe(70);
  });

  it('时长为 0 时热量为 0，不抛错', () => {
    const r = calcCardioCalories({ exercise: running, weightKg: 70, durationMin: 0, speedKmh: 8 });
    expect(r.netKcal).toBe(0);
    expect(r.grossKcal).toBe(0);
  });

  it('负数时长被当作 0 处理', () => {
    const r = calcCardioCalories({ exercise: running, weightKg: 70, durationMin: -30, speedKmh: 8 });
    expect(r.netKcal).toBe(0);
  });

  it('体重为 0 时热量为 0', () => {
    const r = calcCardioCalories({ exercise: running, weightKg: 0, durationMin: 30, speedKmh: 8 });
    expect(r.netKcal).toBe(0);
  });

  it('MET 越高消耗越大', () => {
    const slow = calcCardioCalories({ exercise: walking, weightKg: 70, durationMin: 30, speedKmh: 4 });
    const fast = calcCardioCalories({ exercise: running, weightKg: 70, durationMin: 30, speedKmh: 12 });
    expect(fast.netKcal).toBeGreaterThan(slow.netKcal);
  });
});

describe('时间/距离/速度互推', () => {
  it('距离 5km、速度 10km/h → 30 分钟', () => {
    expect(durationFromDistance(5, 10)).toBe(30);
  });

  it('时长 30 分钟、距离 5km → 10 km/h', () => {
    expect(speedFromDuration(30, 5)).toBe(10);
  });

  it('速度为 0 时不产生 Infinity', () => {
    expect(durationFromDistance(5, 0)).toBe(0);
    expect(speedFromDuration(0, 5)).toBe(0);
  });
});

describe('运动数据库完整性', () => {
  it('每种有氧运动都有 MET 来源说明与合法 baseMet', () => {
    for (const e of CARDIO_EXERCISES) {
      expect(e.metSource.length).toBeGreaterThan(0);
      expect(e.baseMet).toBeGreaterThan(0);
      expect(e.baseMet).toBeLessThanOrEqual(23);
    }
  });

  it('有氧运动 id 唯一', () => {
    const ids = CARDIO_EXERCISES.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('自定义运动（无 fields）也能被计算', () => {
    const custom: CardioExercise = {
      id: 'custom_dance',
      name: '跳舞',
      type: 'cardio',
      baseMet: 7.5,
      fields: [],
      metModel: 'fixed',
      metSource: '自定义',
      custom: true,
    };
    const r = calcCardioCalories({ exercise: custom, weightKg: 60, durationMin: 40 });
    // (7.5 - 1) × 60 × (40/60) = 260
    expect(r.netKcal).toBe(260);
  });
});
