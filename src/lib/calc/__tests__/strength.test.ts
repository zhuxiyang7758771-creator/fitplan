import { describe, it, expect } from 'vitest';
import {
  estimateStrength,
  calcVolume,
  intensityTier,
  estimate1Rm,
  effortSecPerSet,
  bestSetOf,
  REST_MET,
} from '../strength';
import { STRENGTH_EXERCISES } from '@/data/exercises';

const squat = STRENGTH_EXERCISES.find((e) => e.id === 'squat')!;
const curl = STRENGTH_EXERCISES.find((e) => e.id === 'bicep_curl')!;

describe('训练量', () => {
  it('总训练量 = 重量 × 次数 × 组数', () => {
    const sets = Array.from({ length: 4 }, () => ({ weightKg: 60, reps: 8 }));
    expect(calcVolume(sets)).toBe(60 * 8 * 4);
  });

  it('过滤掉 reps 为 0 的组', () => {
    const sets = [
      { weightKg: 60, reps: 8 },
      { weightKg: 60, reps: 0 },
    ];
    expect(calcVolume(sets)).toBe(480);
  });

  it('负重为 0（自重动作）不会让训练量变成 NaN', () => {
    const sets = [{ weightKg: 0, reps: 10 }];
    expect(calcVolume(sets)).toBe(0);
  });
});

describe('时长模型', () => {
  it('每组做功时长随次数线性增加，且被 clamp 在 30–100s', () => {
    expect(effortSecPerSet(8)).toBe(50); // 30 + 8×2.5
    expect(effortSecPerSet(1)).toBe(32.5);
    expect(effortSecPerSet(100)).toBe(100); // 上限
    expect(effortSecPerSet(-5)).toBe(30); // 下限
  });

  it('4 组 × 8 次 × 休息 150s → 做功 3.3min、休息 7.5min', () => {
    const r = estimateStrength({
      exercise: squat,
      sets: Array.from({ length: 4 }, () => ({ weightKg: 60, reps: 8 })),
      restSec: 150,
      bodyWeightKg: 70,
    });
    expect(r.effortMin).toBeCloseTo(3.33, 1);
    expect(r.restMin).toBeCloseTo(7.5, 1);
    expect(r.totalMin).toBeCloseTo(10.83, 1);
  });

  it('单组训练不产生休息时间', () => {
    const r = estimateStrength({
      exercise: squat,
      sets: [{ weightKg: 60, reps: 8 }],
      restSec: 180,
      bodyWeightKg: 70,
    });
    expect(r.restMin).toBe(0);
  });
});

describe('强度分档', () => {
  it('复合动作：60kg / 体重 70kg → 中等', () => {
    expect(intensityTier('squat', 60, 70)).toBe('moderate');
  });

  it('复合动作：80kg / 体重 70kg → 大重量', () => {
    expect(intensityTier('squat', 80, 70)).toBe('vigorous');
  });

  it('孤立动作阈值更低：15kg / 体重 70kg → 中等', () => {
    expect(intensityTier('bicep_curl', 15, 70)).toBe('moderate');
  });

  it('体重为 0 时安全回退到中等', () => {
    expect(intensityTier('squat', 60, 0)).toBe('moderate');
  });
});

describe('力量训练热量', () => {
  it('4×8×60kg 深蹲（体重 70kg）净消耗约 20 kcal', () => {
    const r = estimateStrength({
      exercise: squat,
      sets: Array.from({ length: 4 }, () => ({ weightKg: 60, reps: 8 })),
      restSec: 150,
      bodyWeightKg: 70,
    });
    expect(r.netKcal).toBeGreaterThan(15);
    expect(r.netKcal).toBeLessThan(25);
  });

  it('净消耗 < 毛消耗，差值等于被剔除的基础代谢部分', () => {
    const r = estimateStrength({
      exercise: squat,
      sets: Array.from({ length: 4 }, () => ({ weightKg: 60, reps: 8 })),
      restSec: 150,
      bodyWeightKg: 70,
    });
    expect(r.netKcal).toBeLessThan(r.grossKcal);
    const basePart = r.grossKcal - r.netKcal;
    // 1 MET × 70kg × 总时长(h)
    expect(basePart).toBeCloseTo(70 * (r.totalMin / 60), 0);
  });

  it('大重量比轻重量消耗更多', () => {
    const light = estimateStrength({
      exercise: squat,
      sets: Array.from({ length: 4 }, () => ({ weightKg: 20, reps: 8 })),
      restSec: 150,
      bodyWeightKg: 70,
    });
    const heavy = estimateStrength({
      exercise: squat,
      sets: Array.from({ length: 4 }, () => ({ weightKg: 90, reps: 8 })),
      restSec: 150,
      bodyWeightKg: 70,
    });
    expect(heavy.netKcal).toBeGreaterThan(light.netKcal);
  });

  it('空组列表返回 0 而不抛错', () => {
    const r = estimateStrength({ exercise: squat, sets: [], restSec: 90, bodyWeightKg: 70 });
    expect(r.netKcal).toBe(0);
    expect(r.volumeKg).toBe(0);
    expect(r.totalMin).toBe(0);
  });

  it('自重动作（重量 0）被排除，不产生负消耗', () => {
    const r = estimateStrength({
      exercise: curl,
      sets: [{ weightKg: 0, reps: 10 }],
      restSec: 60,
      bodyWeightKg: 70,
    });
    expect(r.netKcal).toBe(0);
    expect(r.volumeKg).toBe(0);
  });

  it('休息时长不为负', () => {
    const r = estimateStrength({
      exercise: squat,
      sets: Array.from({ length: 3 }, () => ({ weightKg: 60, reps: 8 })),
      restSec: -100,
      bodyWeightKg: 70,
    });
    expect(r.restMin).toBeGreaterThanOrEqual(0);
    expect(r.netKcal).toBeGreaterThanOrEqual(0);
  });
});

describe('1RM 估算与最佳组', () => {
  it('Epley 公式：60kg × 8 次 → 76kg', () => {
    expect(estimate1Rm(60, 8)).toBeCloseTo(76, 0);
  });

  it('1 次即为该重量本身', () => {
    expect(estimate1Rm(100, 1)).toBe(100);
  });

  it('0 次或 0 重量返回 0', () => {
    expect(estimate1Rm(60, 0)).toBe(0);
    expect(estimate1Rm(0, 8)).toBe(0);
  });

  it('bestSetOf 取重量最大的组', () => {
    const entry = {
      id: 'x',
      date: '2026-01-01',
      exerciseId: 'squat',
      sets: [
        { weightKg: 50, reps: 10 },
        { weightKg: 70, reps: 5 },
        { weightKg: 60, reps: 8 },
      ],
      restSec: 90,
      weightSnapshotKg: 70,
      createdAt: '',
    };
    expect(bestSetOf(entry)?.weightKg).toBe(70);
  });
});

describe('力量训练数据库完整性', () => {
  it('每个动作都有完整默认值与 MET 三档', () => {
    for (const e of STRENGTH_EXERCISES) {
      expect(e.name.length).toBeGreaterThan(0);
      expect(e.muscleGroup.length).toBeGreaterThan(0);
      expect(e.metLight).toBeLessThan(e.metVigorous);
      expect(e.defaultSets).toBeGreaterThan(0);
      expect(e.defaultReps).toBeGreaterThan(0);
      expect(e.defaultRestSec).toBeGreaterThanOrEqual(0);
    }
  });

  it('休息 MET 处于静息水平', () => {
    expect(REST_MET).toBeGreaterThan(1);
    expect(REST_MET).toBeLessThan(2);
  });
});
