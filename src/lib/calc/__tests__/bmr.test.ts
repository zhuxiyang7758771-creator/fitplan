import { describe, it, expect } from 'vitest';
import { mifflinStJeor, katchMcArdle, harrisBenedict, calcBmr, calcBmi, bmiCategory } from '../bmr';
import { calcTdee, calcTef, ACTIVITY_FACTORS } from '../tdee';

describe('BMR 公式', () => {
  it('Mifflin-St Jeor 男性：70kg / 175cm / 30岁 ≈ 1648.8', () => {
    expect(mifflinStJeor(70, 175, 30, 'male')).toBeCloseTo(1648.75, 1);
  });

  it('Mifflin-St Jeor 女性：70kg / 175cm / 30岁 ≈ 1482.8', () => {
    expect(mifflinStJeor(70, 175, 30, 'female')).toBeCloseTo(1482.75, 1);
  });

  it('Katch-McArdle：70kg / 体脂 20% ≈ 1579.6', () => {
    expect(katchMcArdle(70, 20)).toBeCloseTo(1579.6, 1);
  });

  it('Harris-Benedict 男性：70kg / 175cm / 30岁 ≈ 1695.7', () => {
    expect(harrisBenedict(70, 175, 30, 'male')).toBeCloseTo(1695.67, 1);
  });

  it('calcBmr 按 formula 分发', () => {
    const base = { weightKg: 70, heightCm: 175, age: 30, gender: 'male' as const };
    expect(calcBmr({ ...base, formula: 'mifflin' })).toBeCloseTo(1648.8, 0);
    expect(calcBmr({ ...base, formula: 'harris' })).toBeCloseTo(1695.7, 0);
  });

  it('选择 katch 但体脂缺失时回退到 Mifflin', () => {
    const v = calcBmr({
      weightKg: 70,
      heightCm: 175,
      age: 30,
      gender: 'male',
      formula: 'katch',
    });
    expect(v).toBeCloseTo(1648.8, 0);
  });

  it('选择 katch 且体脂合法时使用去脂体重公式', () => {
    const v = calcBmr({
      weightKg: 70,
      heightCm: 175,
      age: 30,
      gender: 'male',
      bodyFatPct: 20,
      formula: 'katch',
    });
    expect(v).toBeCloseTo(1579.6, 0);
  });

  it('体脂率非法（0 或 ≥100）时不会产出荒谬值', () => {
    const v = calcBmr({
      weightKg: 70,
      heightCm: 175,
      age: 30,
      gender: 'male',
      bodyFatPct: 150,
      formula: 'katch',
    });
    expect(v).toBeGreaterThan(1000);
    expect(v).toBeLessThan(2500);
  });
});

describe('BMI', () => {
  it('70kg / 175cm ≈ 22.9', () => {
    expect(calcBmi(70, 175)).toBeCloseTo(22.9, 1);
  });

  it('身高为 0 时返回 0 而不是 Infinity', () => {
    expect(calcBmi(70, 0)).toBe(0);
  });

  it('分级符合中国成人标准', () => {
    expect(bmiCategory(17).label).toBe('偏瘦');
    expect(bmiCategory(22).label).toBe('正常');
    expect(bmiCategory(25).label).toBe('超重');
    expect(bmiCategory(30).label).toBe('肥胖');
  });
});

describe('TDEE 与 TEF', () => {
  it('TDEE = BMR × 活动系数', () => {
    expect(calcTdee(1600, 'moderate')).toBe(2480);
    expect(ACTIVITY_FACTORS.sedentary).toBe(1.2);
  });

  it('TEF = (BMR + 运动) × 10%', () => {
    expect(calcTef(1600, 400)).toBe(200);
  });

  it('TEF 不会把运动消耗重复计入基础代谢', () => {
    const bmr = 1600;
    const ex = 0;
    expect(calcTef(bmr, ex)).toBe(160); // 仅为 BMR 的 10%
  });
});
