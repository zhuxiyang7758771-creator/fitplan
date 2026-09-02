import type { AppData, CardioEntry, StrengthEntry, WeightEntry } from '@/types';
import { sanitizeData } from './schema';
import { migrate } from './migrations';
import { cardioNetKcal, cardioMet, strengthEstimate, buildExerciseIndex } from '@/lib/calc/stats';
import { findCardioExercise, findStrengthExercise } from '@/data/exercises';
import { todayKey } from '@/lib/calc/date';

/**
 * 数据导入导出
 *
 * 导出 JSON 为完整快照（含 schemaVersion），保证跨版本升级后仍可恢复。
 * 导入时对任意来源做深度清洗 + 迁移，脏数据被丢弃但不会中断导入。
 */

export interface ExportBundle {
  app: 'FitTrack';
  exportedAt: string;
  schemaVersion: number;
  data: AppData;
}

export function buildExportBundle(data: AppData): ExportBundle {
  return {
    app: 'FitTrack',
    exportedAt: new Date().toISOString(),
    schemaVersion: data.schemaVersion,
    data,
  };
}

export function serializeJson(data: AppData): string {
  return JSON.stringify(buildExportBundle(data), null, 2);
}

export interface ImportResult {
  ok: boolean;
  data?: AppData;
  message: string;
  /** 被清洗丢弃的条目数提示 */
  warnings?: string[];
}

/** 解析导入的 JSON 字符串（兼容「裸 data」与「带外壳的 bundle」两种格式） */
export function parseImport(text: string): ImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, message: '文件不是合法的 JSON 格式' };
  }

  if (typeof parsed !== 'object' || parsed === null) {
    return { ok: false, message: '文件内容为空或格式不正确' };
  }

  const bundle = parsed as Partial<ExportBundle>;
  const rawData =
    bundle.data && typeof bundle.data === 'object' ? bundle.data : (parsed as AppData);

  if (!rawData || typeof rawData !== 'object') {
    return { ok: false, message: '未找到 FitTrack 数据主体' };
  }

  const before = {
    weights: Array.isArray(rawData.weights) ? rawData.weights.length : 0,
    cardio: Array.isArray(rawData.cardio) ? rawData.cardio.length : 0,
    strength: Array.isArray(rawData.strength) ? rawData.strength.length : 0,
  };

  const cleaned = migrate(sanitizeData(rawData));

  const warnings: string[] = [];
  const after = {
    weights: cleaned.weights.length,
    cardio: cleaned.cardio.length,
    strength: cleaned.strength.length,
  };
  if (after.weights < before.weights)
    warnings.push(`体重记录：${before.weights - after.weights} 条格式异常被忽略`);
  if (after.cardio < before.cardio)
    warnings.push(`有氧记录：${before.cardio - after.cardio} 条格式异常被忽略`);
  if (after.strength < before.strength)
    warnings.push(`力量记录：${before.strength - after.strength} 条格式异常被忽略`);

  return {
    ok: true,
    data: cleaned,
    message: `导入成功：体重 ${after.weights} 条 / 有氧 ${after.cardio} 条 / 力量 ${after.strength} 条`,
    warnings: warnings.length ? warnings : undefined,
  };
}

/* ---------------- CSV ---------------- */

/** CSV 单元格转义：处理引号、逗号、换行，并防御公式注入 */
function csvCell(value: unknown): string {
  let s = value == null ? '' : String(value);
  // 防 CSV 公式注入（Excel/Sheets 会执行 = + - @ 开头的单元格）
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

function toCsv(headers: string[], rows: unknown[][]): string {
  // BOM 让 Excel 正确识别 UTF-8 中文
  const lines = [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))];
  return `\uFEFF${lines.join('\r\n')}`;
}

export function cardioToCsv(rows: CardioEntry[], data: AppData): string {
  const idx = buildExerciseIndex(data.customExercises);
  return toCsv(
    ['日期', '运动', '时长(分钟)', '距离(km)', '速度(km/h)', '坡度(%)', '平均心率', 'MET', '净消耗(kcal)', '备注'],
    rows.map((e) => {
      const def = findCardioExercise(e.exerciseId, data.customExercises.filter((x) => x.type === 'cardio') as never);
      return [
        e.date,
        def?.name ?? e.exerciseId,
        e.durationMin,
        e.distanceKm ?? '',
        e.speedKmh ?? '',
        e.inclinePct ?? '',
        e.avgHeartRate ?? '',
        cardioMet(e, idx).toFixed(1),
        cardioNetKcal(e, idx),
        e.note ?? '',
      ];
    }),
  );
}

export function strengthToCsv(rows: StrengthEntry[], data: AppData): string {
  const idx = buildExerciseIndex(data.customExercises);
  return toCsv(
    ['日期', '动作', '组数', '每组成绩(kg×次)', '总训练量(kg)', '组间休息(秒)', '估算时长(分钟)', '净消耗(kcal)', '备注'],
    rows.map((e) => {
      const def = findStrengthExercise(e.exerciseId, data.customExercises.filter((x) => x.type === 'strength') as never);
      const est = strengthEstimate(e, idx);
      return [
        e.date,
        def?.name ?? e.exerciseId,
        e.sets.length,
        e.sets.map((s) => `${s.weightKg}×${s.reps}`).join(' / '),
        est.volumeKg,
        e.restSec,
        est.totalMin,
        est.netKcal,
        e.note ?? '',
      ];
    }),
  );
}

export function weightsToCsv(rows: WeightEntry[]): string {
  return toCsv(
    ['日期', '体重(kg)', '备注'],
    rows.sort((a, b) => (a.date < b.date ? -1 : 1)).map((w) => [w.date, w.weightKg, w.note ?? '']),
  );
}

/** 触发浏览器下载 */
export function downloadFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportJson(data: AppData): void {
  downloadFile(`fittrack-backup-${todayKey()}.json`, serializeJson(data), 'application/json');
}

export function exportCsv(data: AppData, kind: 'cardio' | 'strength' | 'weights'): void {
  const stamp = todayKey();
  if (kind === 'cardio') {
    downloadFile(`fittrack-cardio-${stamp}.csv`, cardioToCsv(data.cardio, data), 'text/csv');
  } else if (kind === 'strength') {
    downloadFile(`fittrack-strength-${stamp}.csv`, strengthToCsv(data.strength, data), 'text/csv');
  } else {
    downloadFile(`fittrack-weights-${stamp}.csv`, weightsToCsv(data.weights), 'text/csv');
  }
}
