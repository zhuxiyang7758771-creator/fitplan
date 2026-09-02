import type { Gender, Profile } from '@/types';

/**
 * BMR（基础代谢率）计算
 *
 * 三个公式均为学界常用估算式，结果仅为估算值，非医学精确测量。
 * 单位约定：weightKg 千克，heightCm 厘米，age 岁。
 */

/** Mifflin-St Jeor（1990）—— 默认推荐 */
export function mifflinStJeor(
  weightKg: number,
  heightCm: number,
  age: number,
  gender: Gender,
): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return gender === 'male' ? base + 5 : base - 161;
}

/** Katch-McArdle —— 需要体脂率，去脂体重口径，对低体脂人群更贴合 */
export function katchMcArdle(weightKg: number, bodyFatPct: number): number {
  const leanMass = weightKg * (1 - bodyFatPct / 100);
  return 370 + 21.6 * leanMass;
}

/** Harris-Benedict（1919，1984 修订）—— 历史沿用的备选公式 */
export function harrisBenedict(
  weightKg: number,
  heightCm: number,
  age: number,
  gender: Gender,
): number {
  return gender === 'male'
    ? 88.362 + 13.397 * weightKg + 4.799 * heightCm - 5.677 * age
    : 447.593 + 9.247 * weightKg + 3.098 * heightCm - 4.33 * age;
}

/** 按指定公式计算 BMR；体脂率缺失时 Katch-McArdle 自动回退到 Mifflin */
export function calcBmr(p: {
  weightKg: number;
  heightCm: number;
  age: number;
  gender: Gender;
  bodyFatPct?: number;
  formula: Profile['bmrFormula'];
}): number {
  const { weightKg, heightCm, age, gender, bodyFatPct, formula } = p;
  if (formula === 'katch' && bodyFatPct != null && bodyFatPct > 0 && bodyFatPct < 100) {
    return round1(katchMcArdle(weightKg, bodyFatPct));
  }
  if (formula === 'harris') {
    return round1(harrisBenedict(weightKg, heightCm, age, gender));
  }
  return round1(mifflinStJeor(weightKg, heightCm, age, gender));
}

export function calcBmi(weightKg: number, heightCm: number): number {
  if (heightCm <= 0) return 0;
  const m = heightCm / 100;
  return round1(weightKg / (m * m));
}

/** BMI 中国成人标准分级（WS/T 428-2013） */
export function bmiCategory(bmi: number): { label: string; tone: 'low' | 'ok' | 'warn' | 'high' } {
  if (bmi <= 0) return { label: '—', tone: 'ok' };
  if (bmi < 18.5) return { label: '偏瘦', tone: 'low' };
  if (bmi < 24) return { label: '正常', tone: 'ok' };
  if (bmi < 28) return { label: '超重', tone: 'warn' };
  return { label: '肥胖', tone: 'high' };
}

/** 去脂体重与体脂量 */
export function bodyComposition(weightKg: number, bodyFatPct?: number) {
  if (bodyFatPct == null || bodyFatPct <= 0 || bodyFatPct >= 100) return null;
  const fatMass = (weightKg * bodyFatPct) / 100;
  return {
    fatMassKg: round1(fatMass),
    leanMassKg: round1(weightKg - fatMass),
  };
}

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
