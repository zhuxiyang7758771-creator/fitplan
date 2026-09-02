/** 展示用数值格式化（不影响计算精度） */
export function fmtNum(n: number, digits = 0): string {
  if (!Number.isFinite(n)) return '0';
  return n.toLocaleString('zh-CN', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

export function fmtKcal(n: number): string {
  return fmtNum(Math.round(n)) + ' kcal';
}

export function fmtWeight(n: number, digits = 1): string {
  return fmtNum(Math.round(n * 10) / 10, digits) + ' kg';
}

export function fmtMinutes(n: number): string {
  const m = Math.round(n);
  if (m < 60) return `${m} 分钟`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} 小时 ${r} 分` : `${h} 小时`;
}

export function fmtPct(n: number): string {
  return `${Math.round(n)}%`;
}
