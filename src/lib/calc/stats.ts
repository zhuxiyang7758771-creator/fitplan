import type {
  AppData,
  CardioEntry,
  StrengthEntry,
  Exercise,
  DailySummary,
  WeekSummary,
  Goals,
} from '@/types';
import { calcBmr } from './bmr';
import { calcTef } from './tdee';
import { calcCardioCalories, calcCardioMet } from './met';
import { estimateStrength, calcVolume, estimate1Rm, bestSetOf } from './strength';
import {
  CARDIO_EXERCISES,
  STRENGTH_EXERCISES,
  findStrengthExercise,
} from '@/data/exercises';
import { lastNDaysKeys, weekRange, todayKey, addDaysKey, type DateKey } from './date';

/** 运动库（内置 + 自定义），供聚合计算解析运动定义 */
export interface ExerciseIndex {
  cardio: ReturnType<typeof buildCardioIndex>;
  strength: ReturnType<typeof buildStrengthIndex>;
}

type CardioIndex = Map<string, (typeof CARDIO_EXERCISES)[number]>;
type StrengthIndex = Map<string, (typeof STRENGTH_EXERCISES)[number]>;

function buildCardioIndex(custom: Exercise[]): CardioIndex {
  const m: CardioIndex = new Map();
  for (const e of CARDIO_EXERCISES) m.set(e.id, e);
  for (const e of custom) if (e.type === 'cardio') m.set(e.id, e);
  return m;
}

function buildStrengthIndex(custom: Exercise[]): StrengthIndex {
  const m: StrengthIndex = new Map();
  for (const e of STRENGTH_EXERCISES) m.set(e.id, e);
  for (const e of custom) if (e.type === 'strength') m.set(e.id, e);
  return m;
}

export function buildExerciseIndex(custom: Exercise[]): ExerciseIndex {
  return { cardio: buildCardioIndex(custom), strength: buildStrengthIndex(custom) };
}

/** 兜底运动定义：自定义运动被删除后，历史记录仍可解析 */
const FALLBACK_CARDIO = {
  id: 'unknown',
  name: '未知有氧',
  type: 'cardio' as const,
  baseMet: 6,
  metModel: 'fixed' as const,
  fields: [],
  metSource: '兜底值',
};

const FALLBACK_STRENGTH = {
  id: 'unknown',
  name: '未知力量动作',
  type: 'strength' as const,
  muscleGroup: '未知',
  defaultRestSec: 90,
  defaultReps: 10,
  defaultSets: 3,
  metLight: 3,
  metModerate: 5,
  metVigorous: 6,
};

/** 单条有氧记录的净热量（kcal） */
export function cardioNetKcal(e: CardioEntry, idx: ExerciseIndex): number {
  const def = idx.cardio.get(e.exerciseId) ?? FALLBACK_CARDIO;
  // 运动定义缺失时优先使用记录时的 MET 快照
  if (!idx.cardio.has(e.exerciseId) && e.metSnapshot != null) {
    return Math.round((e.metSnapshot - 1) * e.weightSnapshotKg * (e.durationMin / 60));
  }
  return calcCardioCalories({
    exercise: def,
    weightKg: e.weightSnapshotKg,
    durationMin: e.durationMin,
    speedKmh: e.speedKmh,
    inclinePct: e.inclinePct,
  }).netKcal;
}

/** 单条有氧记录的 MET */
export function cardioMet(e: CardioEntry, idx: ExerciseIndex): number {
  const def = idx.cardio.get(e.exerciseId) ?? FALLBACK_CARDIO;
  if (!idx.cardio.has(e.exerciseId) && e.metSnapshot != null) return e.metSnapshot;
  return calcCardioMet({
    exercise: def,
    speedKmh: e.speedKmh,
    inclinePct: e.inclinePct,
  });
}

/** 单条力量记录的估算结果 */
export function strengthEstimate(e: StrengthEntry, idx: ExerciseIndex) {
  const def = idx.strength.get(e.exerciseId) ?? FALLBACK_STRENGTH;
  return estimateStrength({
    exercise: def,
    sets: e.sets,
    restSec: e.restSec,
    bodyWeightKg: e.weightSnapshotKg,
  });
}

export function strengthNetKcal(e: StrengthEntry, idx: ExerciseIndex): number {
  return strengthEstimate(e, idx).netKcal;
}

export function strengthMinutes(e: StrengthEntry, idx: ExerciseIndex): number {
  return strengthEstimate(e, idx).totalMin;
}

/** 某天的体重：取该日及之前最近一次记录（体重是状态量，向前填充） */
export function weightOnDate(date: DateKey, weights: AppData['weights']): number {
  const sorted = [...weights].sort((a, b) => (a.date < b.date ? 1 : -1));
  const hit = sorted.find((w) => w.date <= date);
  return hit?.weightKg ?? 0;
}

/** 某天的有效体重：无记录时回退到资料中的当前体重 */
export function effectiveWeightOnDate(date: DateKey, data: AppData): number {
  return weightOnDate(date, data.weights) || data.profile.currentWeightKg;
}

/**
 * 某天的 BMR（使用该日体重 + 当前资料参数）
 * 统一取整：后续 TEF / 总消耗均由整数推导，避免浮点误差在 UI 上出现 2107.8000000000002 这类值
 */
export function bmrOnDate(date: DateKey, data: AppData): number {
  const w = effectiveWeightOnDate(date, data);
  return Math.round(
    calcBmr({
      weightKg: w,
      heightCm: data.profile.heightCm,
      age: data.profile.age,
      gender: data.profile.gender,
      bodyFatPct: data.profile.bodyFatPct,
      formula: data.profile.bmrFormula,
    }),
  );
}

/** 单日汇总 */
export function calcDailySummary(date: DateKey, data: AppData, idx: ExerciseIndex): DailySummary {
  const dayCardio = data.cardio.filter((e) => e.date === date);
  const dayStrength = data.strength.filter((e) => e.date === date);

  const cardioKcal = dayCardio.reduce((s, e) => s + cardioNetKcal(e, idx), 0);
  const strengthKcal = dayStrength.reduce((s, e) => s + strengthNetKcal(e, idx), 0);
  const exerciseKcal = cardioKcal + strengthKcal;

  const minutes =
    dayCardio.reduce((s, e) => s + e.durationMin, 0) +
    dayStrength.reduce((s, e) => s + strengthMinutes(e, idx), 0);

  const volume = dayStrength.reduce((s, e) => s + calcVolume(e.sets), 0);
  const bmr = bmrOnDate(date, data);
  const tef = data.settings.showTef ? calcTef(bmr, exerciseKcal) : 0;

  return {
    date,
    weightKg: Math.round(effectiveWeightOnDate(date, data) * 10) / 10,
    bmrKcal: bmr,
    exerciseKcal,
    tefKcal: tef,
    totalKcal: bmr + exerciseKcal + tef,
    exerciseMinutes: Math.round(minutes),
    sessionCount: dayCardio.length + dayStrength.length,
    strengthVolumeKg: Math.round(volume),
  };
}

/** 周汇总 */
export function calcWeekSummary(date: DateKey, data: AppData, idx: ExerciseIndex): WeekSummary {
  const { start, end } = weekRange(date, data.settings.weekStartsOn);
  const inRange = (d: string) => d >= start && d <= end;
  const cardio = data.cardio.filter((e) => inRange(e.date));
  const strength = data.strength.filter((e) => inRange(e.date));

  return {
    weekStart: start,
    weekEnd: end,
    sessionCount: cardio.length + strength.length,
    exerciseKcal:
      cardio.reduce((s, e) => s + cardioNetKcal(e, idx), 0) +
      strength.reduce((s, e) => s + strengthNetKcal(e, idx), 0),
    exerciseMinutes: Math.round(
      cardio.reduce((s, e) => s + e.durationMin, 0) +
        strength.reduce((s, e) => s + strengthMinutes(e, idx), 0),
    ),
    strengthVolumeKg: Math.round(strength.reduce((s, e) => s + calcVolume(e.sets), 0)),
  };
}

/* ---------------- 趋势序列 ---------------- */

export interface DailyPoint {
  date: DateKey;
  label: string;
}

export interface WeightPoint extends DailyPoint {
  weightKg: number | null;
}

/** 体重趋势（无记录的日期为 null，图表断开而非补 0） */
export function weightSeries(days: number, data: AppData, from: DateKey = todayKey()) {
  const keys = lastNDaysKeys(days, from);
  const byDate = new Map(data.weights.map((w) => [w.date, w.weightKg]));
  return keys.map((k) => ({
    date: k,
    label: k.slice(5),
    weightKg: byDate.has(k) ? (byDate.get(k) as number) : null,
  }));
}

export interface CaloriePoint extends DailyPoint {
  bmr: number;
  exercise: number;
  tef: number;
  total: number;
}

/** 每日消耗构成趋势（BMR / 运动 / TEF 堆叠） */
export function calorieSeries(
  days: number,
  data: AppData,
  idx: ExerciseIndex,
  from: DateKey = todayKey(),
): CaloriePoint[] {
  const keys = lastNDaysKeys(days, from);
  return keys.map((k) => {
    const s = calcDailySummary(k, data, idx);
    return {
      date: k,
      label: k.slice(5),
      bmr: s.bmrKcal,
      exercise: s.exerciseKcal,
      tef: s.tefKcal,
      total: s.totalKcal,
    };
  });
}

export interface WeekPoint {
  weekStart: DateKey;
  label: string;
  sessions: number;
  minutes: number;
  kcal: number;
  volumeKg: number;
}

/** 按周聚合（用于「每周运动次数/时长」柱状图） */
export function weeklySeries(weeks: number, data: AppData, idx: ExerciseIndex): WeekPoint[] {
  const out: WeekPoint[] = [];
  const wsOn = data.settings.weekStartsOn;
  for (let i = weeks - 1; i >= 0; i--) {
    const anchor = addDaysKey(todayKey(), -i * 7);
    const { start } = weekRange(anchor, wsOn);
    if (out.length && out[out.length - 1].weekStart === start) continue;

    const r = weekRange(anchor, wsOn);
    const inRange = (d: string) => d >= r.start && d <= r.end;
    const cardio = data.cardio.filter((e) => inRange(e.date));
    const strength = data.strength.filter((e) => inRange(e.date));

    out.push({
      weekStart: start,
      label: start.slice(5),
      sessions: cardio.length + strength.length,
      minutes: Math.round(
        cardio.reduce((s, e) => s + e.durationMin, 0) +
          strength.reduce((s, e) => s + strengthMinutes(e, idx), 0),
      ),
      kcal:
        cardio.reduce((s, e) => s + cardioNetKcal(e, idx), 0) +
        strength.reduce((s, e) => s + strengthNetKcal(e, idx), 0),
      volumeKg: Math.round(strength.reduce((s, e) => s + calcVolume(e.sets), 0)),
    });
  }
  return out;
}

export interface VolumePoint extends DailyPoint {
  volumeKg: number;
}

/** 力量训练总量趋势 */
export function strengthVolumeSeries(days: number, data: AppData, from: DateKey = todayKey()) {
  const keys = lastNDaysKeys(days, from);
  return keys.map((k) => ({
    date: k,
    label: k.slice(5),
    volumeKg: Math.round(
      data.strength.filter((e) => e.date === k).reduce((s, e) => s + calcVolume(e.sets), 0),
    ),
  }));
}

export interface ExerciseProgressPoint extends DailyPoint {
  maxWeightKg: number;
  est1Rm: number;
  volumeKg: number;
}

/** 某个力量动作的历史重量变化 */
export function exerciseProgress(
  exerciseId: string,
  days: number,
  data: AppData,
  from: DateKey = todayKey(),
): ExerciseProgressPoint[] {
  const keys = new Set(lastNDaysKeys(days, from));
  return data.strength
    .filter((e) => e.exerciseId === exerciseId && keys.has(e.date))
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map((e) => {
      const best = bestSetOf(e);
      return {
        date: e.date,
        label: e.date.slice(5),
        maxWeightKg: best?.weightKg ?? 0,
        est1Rm: best ? estimate1Rm(best.weightKg, best.reps) : 0,
        volumeKg: Math.round(calcVolume(e.sets)),
      };
    });
}

/* ---------------- 目标达成 ---------------- */

export interface GoalProgressItem {
  key: string;
  label: string;
  current: number;
  target: number;
  unit: string;
  percent: number;
  /** 体重目标是「越接近越好」，用差值展示而非完成度 */
  mode: 'progress' | 'delta';
}

export function goalProgress(data: AppData, idx: ExerciseIndex): GoalProgressItem[] {
  const goals: Goals = data.goals;
  const week = calcWeekSummary(todayKey(), data, idx);
  const currentWeight = weightOnDate(todayKey(), data.weights) || data.profile.currentWeightKg;

  const pct = (cur: number, target: number) =>
    target > 0 ? Math.min(100, Math.round((cur / target) * 100)) : 0;

  const items: GoalProgressItem[] = [
    {
      key: 'weight',
      label: '目标体重',
      current: Math.round(currentWeight * 10) / 10,
      target: goals.targetWeightKg,
      unit: 'kg',
      percent: goals.targetWeightKg > 0 ? pct(currentWeight, goals.targetWeightKg) : 0,
      mode: 'delta',
    },
    {
      key: 'sessions',
      label: '每周运动次数',
      current: week.sessionCount,
      target: goals.weeklySessions,
      unit: '次',
      percent: pct(week.sessionCount, goals.weeklySessions),
      mode: 'progress',
    },
    {
      key: 'minutes',
      label: '每周运动时长',
      current: week.exerciseMinutes,
      target: goals.weeklyMinutes,
      unit: '分钟',
      percent: pct(week.exerciseMinutes, goals.weeklyMinutes),
      mode: 'progress',
    },
    {
      key: 'calories',
      label: '每周运动消耗',
      current: week.exerciseKcal,
      target: goals.weeklyCalories,
      unit: 'kcal',
      percent: pct(week.exerciseKcal, goals.weeklyCalories),
      mode: 'progress',
    },
  ];

  const st = goals.strengthTarget;
  if (st?.exerciseId) {
    const def = findStrengthExercise(st.exerciseId, data.customExercises.filter(
      (e) => e.type === 'strength',
    ) as never);
    const history = data.strength
      .filter((e) => e.exerciseId === st.exerciseId)
      .sort((a, b) => (a.date < b.date ? -1 : 1));
    const last = history[history.length - 1];
    const best = last ? bestSetOf(last) : null;
    const current = last
      ? Math.max(...last.sets.map((s) => s.weightKg))
      : 0;
    items.push({
      key: 'strength',
      label: `${def?.name ?? '力量动作'}目标重量`,
      current,
      target: st.targetWeightKg,
      unit: 'kg',
      percent: pct(current, st.targetWeightKg),
      mode: 'progress',
    });
    void best;
  }

  return items;
}

/** 概览：总训练次数、累计消耗、当前连续天数 */
export function streakDays(data: AppData): number {
  const dates = new Set([
    ...data.cardio.map((e) => e.date),
    ...data.strength.map((e) => e.date),
  ]);
  if (dates.size === 0) return 0;
  let streak = 0;
  let cursor = todayKey();
  // 今天没练则从昨天开始算
  if (!dates.has(cursor)) {
    cursor = addDaysKey(cursor, -1);
  }
  while (dates.has(cursor)) {
    streak++;
    cursor = addDaysKey(cursor, -1);
  }
  return streak;
}

export function lifetimeStats(data: AppData, idx: ExerciseIndex) {
  const sessions = data.cardio.length + data.strength.length;
  const kcal =
    data.cardio.reduce((s, e) => s + cardioNetKcal(e, idx), 0) +
    data.strength.reduce((s, e) => s + strengthNetKcal(e, idx), 0);
  const minutes =
    data.cardio.reduce((s, e) => s + e.durationMin, 0) +
    data.strength.reduce((s, e) => s + strengthMinutes(e, idx), 0);
  const distance = data.cardio.reduce((s, e) => s + (e.distanceKm ?? 0), 0);
  const volume = data.strength.reduce((s, e) => s + calcVolume(e.sets), 0);
  return {
    sessions,
    kcal,
    minutes: Math.round(minutes),
    distanceKm: Math.round(distance * 10) / 10,
    volumeKg: Math.round(volume),
    streak: streakDays(data),
  };
}
