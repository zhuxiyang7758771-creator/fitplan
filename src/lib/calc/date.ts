import {
  format,
  parseISO,
  addDays,
  subDays,
  startOfWeek,
  endOfWeek,
  differenceInCalendarDays,
} from 'date-fns';

export type DateKey = string; // YYYY-MM-DD

/** 取本地时区的今日 key，避免 toISOString 的 UTC 偏移导致跨天错误 */
export function todayKey(now: Date = new Date()): DateKey {
  return format(now, 'yyyy-MM-dd');
}

export function toKey(d: Date): DateKey {
  return format(d, 'yyyy-MM-dd');
}

export function fromKey(key: DateKey): Date {
  return parseISO(key);
}

export function addDaysKey(key: DateKey, n: number): DateKey {
  return toKey(addDays(fromKey(key), n));
}

export function daysBetween(a: DateKey, b: DateKey): number {
  return differenceInCalendarDays(fromKey(b), fromKey(a));
}

/** 生成最近 n 天（含今天）的日期 key 数组，升序 */
export function lastNDaysKeys(n: number, from: DateKey = todayKey()): DateKey[] {
  const keys: DateKey[] = [];
  for (let i = n - 1; i >= 0; i--) {
    keys.push(addDaysKey(from, -i));
  }
  return keys;
}

/** 某日所在周的起止（weekStartsOn: 1=周一, 0=周日） */
export function weekRange(key: DateKey, weekStartsOn: 0 | 1 = 1): { start: DateKey; end: DateKey } {
  const d = fromKey(key);
  return {
    start: toKey(startOfWeek(d, { weekStartsOn })),
    end: toKey(endOfWeek(d, { weekStartsOn })),
  };
}

/** 某日所在周的所有日期 key */
export function weekKeys(key: DateKey, weekStartsOn: 0 | 1 = 1): DateKey[] {
  const { start, end } = weekRange(key, weekStartsOn);
  const out: DateKey[] = [];
  let cur = start;
  while (differenceInCalendarDays(fromKey(end), fromKey(cur)) >= 0) {
    out.push(cur);
    cur = addDaysKey(cur, 1);
  }
  return out;
}

export function subDaysKey(key: DateKey, n: number): DateKey {
  return toKey(subDays(fromKey(key), n));
}

/** 展示用：今天/昨天/月-日 */
export function displayDate(key: DateKey): string {
  const today = todayKey();
  if (key === today) return '今天';
  if (key === addDaysKey(today, -1)) return '昨天';
  return format(fromKey(key), 'M月d日');
}

export function displayWeekday(key: DateKey): string {
  const wd = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return wd[fromKey(key).getDay()];
}

/** 生成日历网格（周一起始，补齐前后空白） */
export function monthGrid(year: number, month: number): Array<DateKey | null> {
  const first = new Date(year, month, 1);
  const start = startOfWeek(first, { weekStartsOn: 1 });
  const cells: Array<DateKey | null> = [];
  for (let i = 0; i < 42; i++) {
    const d = addDays(start, i);
    cells.push(d.getMonth() === month ? toKey(d) : null);
  }
  // 去掉末尾整周空白
  while (cells.length > 35 && cells[cells.length - 1] == null) cells.pop();
  return cells;
}
