import { describe, it, expect } from 'vitest';
import { safeNumber, nonNegativeInt, positiveOrNull, clampRange, validateRange, safeText, uid, HUMAN_RANGES } from '../validation';

describe('safeNumber', () => {
  it('解析数字字符串', () => {
    expect(safeNumber('12.5')).toBe(12.5);
  });

  it('非法输入返回 fallback', () => {
    expect(safeNumber('abc')).toBe(0);
    expect(safeNumber('abc', { fallback: 5 })).toBe(5);
    expect(safeNumber(undefined)).toBe(0);
    expect(safeNumber(null)).toBe(0);
    expect(safeNumber('')).toBe(0);
  });

  it('NaN / Infinity 被拦截', () => {
    expect(safeNumber(NaN)).toBe(0);
    expect(safeNumber(Infinity, { fallback: 3 })).toBe(3);
    expect(safeNumber(-Infinity)).toBe(0);
  });

  it('负数被 min 截断', () => {
    expect(safeNumber(-10)).toBe(0);
    expect(safeNumber(-10, { min: -5 })).toBe(-5);
  });

  it('超上限被 max 截断', () => {
    expect(safeNumber(999, { max: 100 })).toBe(100);
  });

  it('精度可控', () => {
    expect(safeNumber(1.23456, { precision: 2 })).toBe(1.23);
  });
});

describe('其他数值防护', () => {
  it('nonNegativeInt 拒绝负数与超大值', () => {
    expect(nonNegativeInt(-3)).toBe(0);
    expect(nonNegativeInt(999999999)).toBe(100000);
  });

  it('positiveOrNull 对 0 与负数返回 null', () => {
    expect(positiveOrNull(0)).toBeNull();
    expect(positiveOrNull(-1)).toBeNull();
    expect(positiveOrNull(5)).toBe(5);
  });

  it('clampRange 处理非法值', () => {
    expect(clampRange(NaN, 1, 10)).toBe(1);
    expect(clampRange(99, 1, 10)).toBe(10);
  });

  it('safeText 去空格并限长', () => {
    expect(safeText('  hi  ')).toBe('hi');
    expect(safeText('x'.repeat(500), 10).length).toBe(10);
    expect(safeText(undefined)).toBe('');
  });

  it('uid 唯一', () => {
    const a = uid('t_');
    const b = uid('t_');
    expect(a).not.toBe(b);
    expect(a.startsWith('t_')).toBe(true);
  });
});

describe('区间校验', () => {
  it('合法值无错误', () => {
    expect(validateRange('age', 30, HUMAN_RANGES.age, '年龄')).toBeNull();
  });

  it('越界返回中文提示', () => {
    const err = validateRange('age', 300, HUMAN_RANGES.age, '年龄');
    expect(err?.message).toContain('年龄');
  });

  it('NaN 返回提示', () => {
    expect(validateRange('weight', NaN, HUMAN_RANGES.weightKg, '体重')?.message).toContain('有效数字');
  });
});
