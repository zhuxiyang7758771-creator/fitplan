import type { ActivityLevel } from '@/types';

/**
 * TDEE（每日总能量消耗）—— 活动系数法
 *
 * ⚠️ 口径警告：TDEE 已通过活动系数把「日常活动 + 运动」的消耗包含在内，
 * 因此 TDEE 不可与首页的「运动消耗」相加，否则会重复计算。
 * 首页的「今日预计总消耗」采用另一套口径：BMR + 运动净消耗 + TEF。
 */

export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2, // 久坐，几乎无运动
  light: 1.375, // 轻度活动，每周 1-3 次
  moderate: 1.55, // 中度活动，每周 3-5 次
  active: 1.725, // 高度活动，每周 6-7 次
  very_active: 1.9, // 极高强度，体力劳动或每日双练
};

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary: '久坐（几乎不运动）',
  light: '轻度（每周 1-3 次）',
  moderate: '中度（每周 3-5 次）',
  active: '高度（每周 6-7 次）',
  very_active: '极高（体力劳动/每日双练）',
};

/** TDEE = BMR × 活动系数 */
export function calcTdee(bmrKcal: number, level: ActivityLevel): number {
  return Math.round(bmrKcal * ACTIVITY_FACTORS[level]);
}

/**
 * TEF（食物热效应）：消化吸收食物本身消耗的热量，约占总摄入/消耗的 10%
 * 此处按 (BMR + 运动净消耗) × 10% 估算
 */
export const TEF_RATIO = 0.1;

export function calcTef(bmrKcal: number, exerciseKcal: number): number {
  return Math.round((bmrKcal + exerciseKcal) * TEF_RATIO);
}

/** 减脂/增肌的 kcal 目标区间（相对 TDEE 的偏移量） */
export const ENERGY_ADJUSTMENTS = {
  cut_mild: -300,
  cut_standard: -500,
  maintain: 0,
  bulk_mild: 300,
} as const;
