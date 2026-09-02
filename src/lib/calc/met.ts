import type { CardioExercise } from '@/types';

/**
 * 有氧运动热量估算 —— 基于 MET（代谢当量）
 *
 * 核心公式（净热量口径，避免与 BMR 重复计算）：
 *   kcal = (MET − 1) × 体重(kg) × 时长(h)
 *
 * 为什么要减 1：
 *   MET × 体重 × 时长 得到的是「该时段的绝对总消耗」，其中已包含这段时间本来就会发生的
 *   基础代谢（1 MET 部分）。而首页的「今日总消耗」= BMR(全天) + 运动消耗，
 *   若此处不减 1，基础代谢会被计算两次。故运动消耗统一采用净 MET（MET − 1）。
 */

const M_PER_MIN_PER_KMH = 1000 / 60; // km/h → m/min
const VO2_REST = 3.5; // 静息摄氧量 ml/kg/min，1 MET
const MET_FLOOR = 1.0;
const MET_CEIL = 23;

function clampMet(met: number): number {
  if (!Number.isFinite(met)) return MET_FLOOR;
  return Math.min(MET_CEIL, Math.max(MET_FLOOR, met));
}

/** ACSM 跑步代谢公式：VO2 = 0.2·v + 0.9·v·g + 3.5（v: m/min, g: 坡度小数） */
function runningVo2(speedKmh: number, grade: number): number {
  const v = speedKmh * M_PER_MIN_PER_KMH;
  return 0.2 * v + 0.9 * v * grade + VO2_REST;
}

/** ACSM 步行代谢公式：VO2 = 0.1·v + 1.8·v·g + 3.5 */
function walkingVo2(speedKmh: number, grade: number): number {
  const v = speedKmh * M_PER_MIN_PER_KMH;
  return 0.1 * v + 1.8 * v * grade + VO2_REST;
}

/**
 * 步行/爬坡 MET：高速时从步行公式平滑过渡到跑步公式
 * ACSM 步行公式适用 3–6 km/h，超过 6.5 km/h（竞走/快走）逐渐趋近跑步代谢
 */
function walkingMet(speedKmh: number, grade: number): number {
  const walk = walkingVo2(speedKmh, grade);
  if (speedKmh <= 6.5) return clampMet(walk / VO2_REST);
  const t = Math.min(1, (speedKmh - 6.5) / 2.5);
  const run = runningVo2(speedKmh, grade);
  return clampMet((walk * (1 - t) + run * t) / VO2_REST);
}

/** 跑步 MET：低速（< 6 km/h，接近快走）时向步行公式过渡 */
function runningMet(speedKmh: number, grade: number): number {
  const run = runningVo2(speedKmh, grade);
  if (speedKmh >= 6) return clampMet(run / VO2_REST);
  const t = Math.max(0, (speedKmh - 4) / 2);
  const walk = walkingVo2(speedKmh, grade);
  return clampMet((walk * (1 - t) + run * t) / VO2_REST);
}

/** 骑行 MET：Compendium 速度分档查表 */
const CYCLING_BANDS: Array<[maxSpeedKmh: number, met: number]> = [
  [16, 4.0],
  [19.3, 6.0],
  [22.5, 8.0],
  [25.7, 10.0],
  [32.2, 12.0],
  [Infinity, 16.0],
];

function cyclingMet(speedKmh: number): number {
  for (const [max, met] of CYCLING_BANDS) {
    if (speedKmh < max) return met;
  }
  return 16.0;
}

export interface MetInput {
  exercise: CardioExercise;
  speedKmh?: number;
  inclinePct?: number;
}

/** 计算某项有氧运动在给定参数下的 MET 值 */
export function calcCardioMet(input: MetInput): number {
  const { exercise, speedKmh, inclinePct } = input;
  const grade = Math.max(0, inclinePct ?? 0) / 100;

  switch (exercise.metModel) {
    case 'running': {
      // 缺速度时用基准 MET
      if (speedKmh == null || speedKmh <= 0) return clampMet(exercise.baseMet);
      return runningMet(speedKmh, grade);
    }
    case 'walking': {
      if (speedKmh == null || speedKmh <= 0) return clampMet(exercise.baseMet);
      return walkingMet(speedKmh, grade);
    }
    case 'cycling': {
      if (speedKmh == null || speedKmh <= 0) return clampMet(exercise.baseMet);
      return cyclingMet(speedKmh);
    }
    default:
      return clampMet(exercise.baseMet);
  }
}

export interface CardioCalorieInput extends MetInput {
  weightKg: number;
  durationMin: number;
}

export interface CardioCalorieResult {
  met: number;
  /** 净消耗（已扣除基础代谢部分），可直接与 BMR 相加 */
  netKcal: number;
  /** 绝对总消耗（含基础代谢部分），仅作对照展示，不可与 BMR 相加 */
  grossKcal: number;
  durationMin: number;
}

/** 有氧运动热量估算 */
export function calcCardioCalories(input: CardioCalorieInput): CardioCalorieResult {
  const weight = Math.max(0, input.weightKg);
  const durationMin = Math.max(0, input.durationMin);
  const met = calcCardioMet(input);
  const hours = durationMin / 60;
  const gross = met * weight * hours;
  const net = (met - 1) * weight * hours;
  return {
    met: Math.round(met * 10) / 10,
    netKcal: Math.round(net),
    grossKcal: Math.round(gross),
    durationMin,
  };
}

/** 由距离与速度推导时长（分钟） */
export function durationFromDistance(distanceKm: number, speedKmh: number): number {
  if (speedKmh <= 0) return 0;
  return (distanceKm / speedKmh) * 60;
}

/** 由时长与速度推导距离（公里） */
export function distanceFromDuration(durationMin: number, speedKmh: number): number {
  return (speedKmh * durationMin) / 60;
}

/** 由时长与距离推导速度（km/h） */
export function speedFromDuration(durationMin: number, distanceKm: number): number {
  if (durationMin <= 0) return 0;
  return (distanceKm / durationMin) * 60;
}
