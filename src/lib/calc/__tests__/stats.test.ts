import { describe, it, expect } from 'vitest';
import {
  buildExerciseIndex,
  calcDailySummary,
  calcWeekSummary,
  weightOnDate,
  effectiveWeightOnDate,
  bmrOnDate,
  cardioNetKcal,
  strengthEstimate,
  weeklySeries,
  weightSeries,
  calorieSeries,
  strengthVolumeSeries,
  exerciseProgress,
  goalProgress,
  lifetimeStats,
  streakDays,
} from '../stats';
import { createEmptyData } from '@/lib/storage/schema';
import { todayKey, addDaysKey, weekRange } from '../date';
import { calcTdee } from '../tdee';
import type { AppData, CardioEntry, StrengthEntry, WeightEntry } from '@/types';

const idx = buildExerciseIndex([]);

function makeData(over: Partial<AppData> = {}): AppData {
  const base = createEmptyData();
  return {
    ...base,
    profile: { ...base.profile, gender: 'male', age: 30, heightCm: 175, currentWeightKg: 70 },
    ...over,
  };
}

function cardio(date: string, over: Partial<CardioEntry> = {}): CardioEntry {
  return {
    id: `c_${date}_${Math.random()}`,
    date,
    exerciseId: 'running',
    durationMin: 30,
    speedKmh: 8,
    weightSnapshotKg: 70,
    createdAt: '',
    ...over,
  };
}

function strength(date: string, over: Partial<StrengthEntry> = {}): StrengthEntry {
  return {
    id: `s_${date}_${Math.random()}`,
    date,
    exerciseId: 'squat',
    sets: Array.from({ length: 4 }, () => ({ weightKg: 60, reps: 8 })),
    restSec: 150,
    weightSnapshotKg: 70,
    createdAt: '',
    ...over,
  };
}

describe('体重取值', () => {
  it('未记录体重时回退到资料中的当前体重', () => {
    const d = makeData();
    expect(weightOnDate(todayKey(), d.weights)).toBe(0); // 原始查询无记录
    expect(effectiveWeightOnDate(todayKey(), d)).toBe(70); // 兜底到资料体重
    expect(calcDailySummary(todayKey(), d, idx).weightKg).toBe(70);
  });

  it('体重是状态量：向前填充最近一次记录', () => {
    const d = makeData({
      weights: [
        { id: 'w1', date: addDaysKey(todayKey(), -5), weightKg: 72, createdAt: '' },
        { id: 'w2', date: addDaysKey(todayKey(), -2), weightKg: 71, createdAt: '' },
      ] as WeightEntry[],
    });
    expect(weightOnDate(addDaysKey(todayKey(), -3), d.weights)).toBe(72);
    expect(weightOnDate(addDaysKey(todayKey(), -1), d.weights)).toBe(71);
    expect(weightOnDate(addDaysKey(todayKey(), -10), d.weights)).toBe(0);
  });

  it('BMR 随当天体重变化，而不是恒定用当前体重', () => {
    const d = makeData({
      weights: [{ id: 'w1', date: addDaysKey(todayKey(), -1), weightKg: 80, createdAt: '' }],
    });
    // 记录日之前尚无体重 → 回退资料体重 70kg
    const before = bmrOnDate(addDaysKey(todayKey(), -2), d);
    // 记录日（含）之后向前填充 80kg
    const after = bmrOnDate(addDaysKey(todayKey(), -1), d);
    expect(after).toBeGreaterThan(before);
    expect(after - before).toBe(100); // 10 × (80-70) = 100，Mifflin 体重项
  });
});

describe('单日汇总', () => {
  it('无运动日：总消耗 = BMR + TEF', () => {
    const d = makeData();
    const s = calcDailySummary(todayKey(), d, idx);
    expect(s.exerciseKcal).toBe(0);
    expect(s.sessionCount).toBe(0);
    expect(s.totalKcal).toBe(s.bmrKcal + s.tefKcal);
  });

  it('有运动日：总消耗 = BMR + 运动净消耗 + TEF', () => {
    const d = makeData({ cardio: [cardio(todayKey())] });
    const s = calcDailySummary(todayKey(), d, idx);
    expect(s.totalKcal).toBe(s.bmrKcal + s.exerciseKcal + s.tefKcal);
    expect(s.sessionCount).toBe(1);
    expect(s.exerciseMinutes).toBe(30);
  });

  it('有氧 + 力量叠加计入同一天', () => {
    const d = makeData({ cardio: [cardio(todayKey())], strength: [strength(todayKey())] });
    const s = calcDailySummary(todayKey(), d, idx);
    expect(s.sessionCount).toBe(2);
    expect(s.strengthVolumeKg).toBe(60 * 8 * 4);
    expect(s.exerciseKcal).toBeGreaterThan(260);
  });

  it('关闭 TEF 后总消耗中不再含食物热效应', () => {
    const base = makeData({ cardio: [cardio(todayKey())] });
    const withTef = calcDailySummary(todayKey(), base, idx);
    const without = calcDailySummary(
      todayKey(),
      { ...base, settings: { ...base.settings, showTef: false } },
      idx,
    );
    expect(without.tefKcal).toBe(0);
    expect(withTef.totalKcal - without.totalKcal).toBe(withTef.tefKcal);
  });

  it('运动消耗与 BMR 不重复：运动消耗为净口径', () => {
    const d = makeData({ cardio: [cardio(todayKey())] });
    const s = calcDailySummary(todayKey(), d, idx);
    // 30 分钟跑步的毛消耗约 302，净消耗约 267，总消耗中只应加 267
    const gross = cardioNetKcal(d.cardio[0], idx) + 70 * 0.5;
    expect(s.exerciseKcal).toBeLessThan(gross);
  });
});

describe('周汇总', () => {
  it('统计本周内的所有记录', () => {
    const { start } = weekRange(todayKey(), 1);
    const d = makeData({
      cardio: [cardio(start), cardio(addDaysKey(start, 1))],
      strength: [strength(addDaysKey(start, 2))],
    });
    const w = calcWeekSummary(todayKey(), d, idx);
    expect(w.sessionCount).toBe(3);
    expect(w.exerciseMinutes).toBe(71); // 30 + 30 + 力量估算时长(10.8) 取整
  });

  it('本周之外的数据不计入', () => {
    const d = makeData({ cardio: [cardio(addDaysKey(todayKey(), -30))] });
    const w = calcWeekSummary(todayKey(), d, idx);
    expect(w.sessionCount).toBe(0);
  });
});

describe('趋势序列', () => {
  it('体重序列长度为 n，无记录日为 null', () => {
    const d = makeData({
      weights: [{ id: 'w1', date: todayKey(), weightKg: 70, createdAt: '' }],
    });
    const s = weightSeries(7, d);
    expect(s).toHaveLength(7);
    expect(s[6].weightKg).toBe(70);
    expect(s[0].weightKg).toBeNull();
  });

  it('热量序列按天给出 BMR/运动/TEF 拆分', () => {
    const d = makeData({ cardio: [cardio(todayKey())] });
    const s = calorieSeries(7, d, idx);
    expect(s).toHaveLength(7);
    expect(s[6].exercise).toBeGreaterThan(0);
    expect(s[6].total).toBe(s[6].bmr + s[6].exercise + s[6].tef);
  });

  it('力量总量序列按天聚合', () => {
    const d = makeData({
      strength: [strength(todayKey()), strength(todayKey())],
    });
    const s = strengthVolumeSeries(7, d);
    expect(s[6].volumeKg).toBe(60 * 8 * 4 * 2);
  });

  it('动作历史按日期升序，含 1RM', () => {
    const d = makeData({
      strength: [strength(addDaysKey(todayKey(), -2)), strength(todayKey())],
    });
    const p = exerciseProgress('squat', 30, d);
    expect(p).toHaveLength(2);
    expect(p[0].date < p[1].date).toBe(true);
    expect(p[0].maxWeightKg).toBe(60);
    expect(p[0].est1Rm).toBeCloseTo(76, 0);
  });

  it('周序列按周聚合且互不重复', () => {
    const d = makeData({
      cardio: [cardio(todayKey()), cardio(addDaysKey(todayKey(), -8))],
    });
    const w = weeklySeries(4, d, idx);
    expect(w.length).toBeGreaterThan(0);
    const sum = w.reduce((s, x) => s + x.sessions, 0);
    expect(sum).toBe(2);
  });
});

describe('目标与总览', () => {
  it('目标完成度不超过 100%', () => {
    const d = makeData({
      goals: { targetWeightKg: 65, weeklySessions: 1, weeklyMinutes: 10, weeklyCalories: 100 },
      cardio: [cardio(todayKey()), cardio(todayKey()), cardio(todayKey())],
    });
    const items = goalProgress(d, idx);
    const sessions = items.find((i) => i.key === 'sessions')!;
    expect(sessions.percent).toBe(100);
  });

  it('空数据时目标完成度为 0', () => {
    const items = goalProgress(makeData(), idx);
    expect(items.find((i) => i.key === 'sessions')?.percent).toBe(0);
  });

  it('连续天数：今天练了算 1 天', () => {
    const d = makeData({ cardio: [cardio(todayKey())] });
    expect(streakDays(d)).toBe(1);
  });

  it('连续天数：连续 3 天', () => {
    const d = makeData({
      cardio: [
        cardio(todayKey()),
        cardio(addDaysKey(todayKey(), -1)),
        cardio(addDaysKey(todayKey(), -2)),
      ],
    });
    expect(streakDays(d)).toBe(3);
  });

  it('无数据时连续天数为 0', () => {
    expect(streakDays(makeData())).toBe(0);
  });

  it('终身统计汇总全部记录', () => {
    const d = makeData({ cardio: [cardio(todayKey())], strength: [strength(todayKey())] });
    const s = lifetimeStats(d, idx);
    expect(s.sessions).toBe(2);
    expect(s.distanceKm).toBe(0);
    expect(s.volumeKg).toBe(1920);
    expect(s.kcal).toBeGreaterThan(0);
  });

  it('TDEE 使用活动系数法，与日总消耗是两套独立口径', () => {
    const d = makeData({ cardio: [cardio(todayKey())] });
    const s = calcDailySummary(todayKey(), d, idx);
    const tdee = calcTdee(s.bmrKcal, 'moderate');
    // TDEE 已内置运动，必然大于等于「无运动日」的口径，但不可与运动消耗再相加
    expect(tdee).toBeGreaterThan(s.bmrKcal);
  });
});

describe('自定义运动缺失时的兜底', () => {
  it('有氧运动定义被删除后仍可用 MET 快照复现热量', () => {
    const entry = cardio(todayKey(), { exerciseId: 'deleted_custom', metSnapshot: 10 });
    const d = makeData({ cardio: [entry] });
    const kcal = cardioNetKcal(entry, idx);
    // (10 - 1) × 70 × 0.5 = 315
    expect(kcal).toBe(315);
  });

  it('力量动作定义被删除后使用兜底参数，不产生 NaN', () => {
    const entry = strength(todayKey(), { exerciseId: 'deleted_strength' });
    const est = strengthEstimate(entry, idx);
    expect(Number.isFinite(est.netKcal)).toBe(true);
    expect(est.netKcal).toBeGreaterThan(0);
  });
});
