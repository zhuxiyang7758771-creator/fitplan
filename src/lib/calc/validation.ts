/**
 * 输入校验与数值防护
 * 所有来自 UI 的数值必须经过此处，杜绝负数、NaN、Infinity 与越界值进入计算与存储。
 */

export interface NumOpts {
  min?: number;
  max?: number;
  /** 解析失败时的默认值 */
  fallback?: number;
  /** 小数位数 */
  precision?: number;
}

/** 安全解析数字：非法输入返回 fallback（默认 0） */
export function safeNumber(input: unknown, opts: NumOpts = {}): number {
  const { min = 0, max = Number.MAX_SAFE_INTEGER, fallback = 0, precision } = opts;
  const raw = typeof input === 'number' ? input : parseFloat(String(input ?? '').trim());
  if (!Number.isFinite(raw)) return fallback;
  let v = Math.min(max, Math.max(min, raw));
  if (precision != null) {
    const p = Math.pow(10, precision);
    v = Math.round(v * p) / p;
  }
  return v;
}

/** 允许 0 但不允许负数的整数 */
export function nonNegativeInt(input: unknown, fallback = 0): number {
  return safeNumber(input, { min: 0, max: 100000, fallback });
}

/** 必填正数（返回 null 表示无效，交由调用方提示） */
export function positiveOrNull(input: unknown, max = 100000): number | null {
  const v = safeNumber(input, { min: 0, max });
  return v > 0 ? v : null;
}

/** 数值区间限制 */
export function clampRange(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}

/** 人体测量学合理区间 */
export const HUMAN_RANGES = {
  age: { min: 10, max: 100 },
  heightCm: { min: 100, max: 250 },
  weightKg: { min: 20, max: 400 },
  bodyFatPct: { min: 3, max: 70 },
  durationMin: { min: 1, max: 600 },
  distanceKm: { min: 0, max: 300 },
  speedKmh: { min: 0.5, max: 60 },
  inclinePct: { min: 0, max: 40 },
  heartRate: { min: 40, max: 260 },
  strengthWeightKg: { min: 0, max: 500 },
  reps: { min: 1, max: 200 },
  sets: { min: 1, max: 30 },
  restSec: { min: 0, max: 600 },
} as const;

export interface FieldError {
  field: string;
  message: string;
}

export function validateRange(
  field: string,
  value: number,
  range: { min: number; max: number },
  label: string,
): FieldError | null {
  if (!Number.isFinite(value)) return { field, message: `${label}必须是有效数字` };
  if (value < range.min || value > range.max) {
    return { field, message: `${label}应在 ${range.min} – ${range.max} 之间` };
  }
  return null;
}

/** 生成简易唯一 ID（不引入 uuid 依赖） */
export function uid(prefix = ''): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}${Date.now().toString(36)}${rand}`;
}

/** 字符串清洗：去首尾空格、限制长度 */
export function safeText(input: unknown, maxLen = 200): string {
  return String(input ?? '')
    .trim()
    .slice(0, maxLen);
}
