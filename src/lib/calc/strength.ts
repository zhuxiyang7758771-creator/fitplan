import type { StrengthEntry, StrengthExercise, StrengthSet } from '@/types';
import { COMPOUND_STRENGTH_IDS } from '@/data/exercises';

/**
 * 力量训练热量估算
 *
 * 与有氧运动的差异（必须区分，不可混用）：
 *  1. 力量训练是间歇性的：做功段与组间休息的代谢水平差异极大，
 *     统一套用一个持续 MET 会严重高估。故采用「分段模型」。
 *  2. 做功段时长按每组次数推导，休息段按实际组间休息计。
 *  3. 强度分档依据「最大使用重量 / 体重」的相对比值，复合动作与孤立动作阈值不同。
 *  4. 同样采用净 MET（MET − 1）口径，避免与 BMR 重复计算。
 *
 * 已知局限（须在 UI 明示）：
 *  本模型不含 EPOC（运动后过量氧耗）与肌肉合成带来的静息代谢提升，
 *  因此力量训练的净热量估算结果通常显著低于有氧运动，这属于正常现象。
 */

/** 组间休息的代谢水平（在器械旁走动、调整呼吸） */
export const REST_MET = 1.5;

/** 每组做功时长（秒）：基础准备 30s + 每次约 2.5s，限制在 30–100s */
export function effortSecPerSet(reps: number): number {
  const raw = 30 + Math.max(0, reps) * 2.5;
  return Math.min(100, Math.max(30, raw));
}

export type IntensityTier = 'light' | 'moderate' | 'vigorous';

/** 依据「最大重量 / 体重」判定相对强度档位 */
export function intensityTier(
  exerciseId: string,
  maxWeightKg: number,
  bodyWeightKg: number,
): IntensityTier {
  if (bodyWeightKg <= 0) return 'moderate';
  const ratio = maxWeightKg / bodyWeightKg;
  return COMPOUND_STRENGTH_IDS.has(exerciseId)
    ? ratio < 0.5
      ? 'light'
      : ratio < 1.0
        ? 'moderate'
        : 'vigorous'
    : ratio < 0.2
      ? 'light'
      : ratio < 0.4
        ? 'moderate'
        : 'vigorous';
}

export function metForTier(ex: StrengthExercise, tier: IntensityTier): number {
  return tier === 'light' ? ex.metLight : tier === 'moderate' ? ex.metModerate : ex.metVigorous;
}

export const TIER_LABELS: Record<IntensityTier, string> = {
  light: '轻',
  moderate: '中',
  vigorous: '大',
};

/** 总训练量 = Σ(重量 × 次数) */
export function calcVolume(sets: StrengthSet[]): number {
  return sets.reduce((sum, s) => sum + Math.max(0, s.weightKg) * Math.max(0, s.reps), 0);
}

export interface StrengthEstimateInput {
  exercise: StrengthExercise;
  sets: StrengthSet[];
  restSec: number;
  bodyWeightKg: number;
}

export interface StrengthEstimateResult {
  volumeKg: number;
  totalMin: number;
  effortMin: number;
  restMin: number;
  tier: IntensityTier;
  met: number;
  /** 净消耗，可直接与 BMR 相加 */
  netKcal: number;
  /** 绝对总消耗，仅作对照，不可与 BMR 相加 */
  grossKcal: number;
}

export function estimateStrength(input: StrengthEstimateInput): StrengthEstimateResult {
  const { exercise, sets, restSec, bodyWeightKg } = input;
  const validSets = sets.filter((s) => s.reps > 0 && s.weightKg > 0);
  const setCount = validSets.length;

  const effortMin =
    validSets.reduce((sum, s) => sum + effortSecPerSet(s.reps), 0) / 60 +
    // 无有效组时不产生做功时长
    0;
  const restMin = (Math.max(0, restSec) * Math.max(0, setCount - 1)) / 60;
  const totalMin = effortMin + restMin;

  const maxWeight = validSets.reduce((m, s) => Math.max(m, s.weightKg), 0);
  const tier = intensityTier(exercise.id, maxWeight, bodyWeightKg);
  const met = metForTier(exercise, tier);

  const weight = Math.max(0, bodyWeightKg);
  const netKcal = (met - 1) * weight * (effortMin / 60) + (REST_MET - 1) * weight * (restMin / 60);
  const grossKcal = met * weight * (effortMin / 60) + REST_MET * weight * (restMin / 60);

  return {
    volumeKg: Math.round(calcVolume(validSets)),
    totalMin: Math.round(totalMin * 10) / 10,
    effortMin: Math.round(effortMin * 10) / 10,
    restMin: Math.round(restMin * 10) / 10,
    tier,
    met,
    netKcal: Math.round(netKcal),
    grossKcal: Math.round(grossKcal),
  };
}

/** 估算 1RM（Epley 公式），用于动作重量趋势参考 */
export function estimate1Rm(weightKg: number, reps: number): number {
  if (reps <= 0 || weightKg <= 0) return 0;
  if (reps === 1) return weightKg;
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}

/** 从一条记录中取该次训练的最佳组（用于动作重量趋势） */
export function bestSetOf(entry: StrengthEntry): StrengthSet | null {
  if (entry.sets.length === 0) return null;
  return entry.sets.reduce((best, s) => (s.weightKg > best.weightKg ? s : best), entry.sets[0]);
}
