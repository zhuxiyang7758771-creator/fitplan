import { describe, it, expect } from 'vitest';
import { sanitizeData, createEmptyData } from '@/lib/storage/schema';
import { migrate } from '@/lib/storage/migrations';
import { serializeJson, parseImport, cardioToCsv, weightsToCsv } from '@/lib/storage/transfer';
import { SCHEMA_VERSION } from '@/types';
import { todayKey } from '../date';

describe('数据清洗', () => {
  it('完全空对象也能产出合法结构', () => {
    const d = sanitizeData({});
    expect(d.schemaVersion).toBe(SCHEMA_VERSION);
    expect(d.weights).toEqual([]);
    expect(d.profile.heightCm).toBeGreaterThan(0);
  });

  it('null / 非对象输入不抛错', () => {
    expect(() => sanitizeData(null)).not.toThrow();
    expect(() => sanitizeData('hello')).not.toThrow();
    expect(sanitizeData(null).cardio).toEqual([]);
  });

  it('丢弃日期非法的记录', () => {
    const d = sanitizeData({
      weights: [
        { id: 'a', date: '2026-01-01', weightKg: 70 },
        { id: 'b', date: 'not-a-date', weightKg: 70 },
        { id: 'c', date: '20260101', weightKg: 70 },
      ],
    });
    expect(d.weights).toHaveLength(1);
  });

  it('丢弃时长为 0 或负数的有氧记录', () => {
    const d = sanitizeData({
      cardio: [
        { id: 'a', date: '2026-01-01', durationMin: 30, weightSnapshotKg: 70 },
        { id: 'b', date: '2026-01-02', durationMin: 0, weightSnapshotKg: 70 },
        { id: 'c', date: '2026-01-03', durationMin: -10, weightSnapshotKg: 70 },
      ],
    });
    expect(d.cardio).toHaveLength(1);
  });

  it('丢弃没有有效组的力量记录', () => {
    const d = sanitizeData({
      strength: [
        { id: 'a', date: '2026-01-01', sets: [{ weightKg: 60, reps: 8 }], restSec: 90 },
        { id: 'b', date: '2026-01-02', sets: [{ weightKg: 60, reps: 0 }], restSec: 90 },
        { id: 'c', date: '2026-01-03', sets: [], restSec: 90 },
      ],
    });
    expect(d.strength).toHaveLength(1);
  });

  it('体重数值被限制在人体合理区间', () => {
    const d = sanitizeData({ weights: [{ id: 'a', date: '2026-01-01', weightKg: -50 }] });
    expect(d.weights[0].weightKg).toBeGreaterThan(0);
  });

  it('同日体重去重', () => {
    const d = sanitizeData({
      weights: [
        { id: 'a', date: '2026-01-01', weightKg: 70 },
        { id: 'b', date: '2026-01-01', weightKg: 71 },
      ],
    });
    expect(d.weights).toHaveLength(1);
  });

  it('非法性别/活动水平回退默认值', () => {
    const d = sanitizeData({ profile: { gender: 'alien', activityLevel: 'unknown' } });
    expect(d.profile.gender).toBe('male');
    expect(d.profile.activityLevel).toBe('moderate');
  });

  it('备注长度被截断，防止超大文本撑爆存储', () => {
    const d = sanitizeData({
      weights: [{ id: 'a', date: '2026-01-01', weightKg: 70, note: 'x'.repeat(1000) }],
    });
    expect(d.weights[0].note!.length).toBe(200);
  });
});

describe('迁移', () => {
  it('旧版本数据被升级到当前 schemaVersion', () => {
    const old = { ...createEmptyData(), schemaVersion: 1 };
    expect(migrate(old).schemaVersion).toBe(SCHEMA_VERSION);
  });

  it('迁移不会丢失已有记录', () => {
    const old = {
      ...createEmptyData(),
      schemaVersion: 1,
      weights: [{ id: 'w1', date: '2026-01-01', weightKg: 70, createdAt: '' }],
    };
    const migrated = migrate(old);
    expect(migrated.weights).toHaveLength(1);
    expect(migrated.weights[0].weightKg).toBe(70);
  });
});

describe('导入导出', () => {
  it('导出的 JSON 可被完整还原（往返一致）', () => {
    const data = createEmptyData();
    data.weights = [{ id: 'w1', date: todayKey(), weightKg: 70, createdAt: '' }];
    const text = serializeJson(data);
    const result = parseImport(text);
    expect(result.ok).toBe(true);
    expect(result.data!.weights).toHaveLength(1);
    expect(result.data!.weights[0].weightKg).toBe(70);
  });

  it('非 JSON 文本给出友好错误', () => {
    const r = parseImport('这不是 JSON');
    expect(r.ok).toBe(false);
    expect(r.message).toContain('JSON');
  });

  it('兼容裸 data 格式（无 bundle 外壳）', () => {
    const raw = JSON.stringify({ weights: [{ id: 'w1', date: '2026-01-01', weightKg: 70 }] });
    const r = parseImport(raw);
    expect(r.ok).toBe(true);
    expect(r.data!.weights).toHaveLength(1);
  });

  it('导入脏数据时给出警告但保留合法部分', () => {
    const raw = JSON.stringify({
      weights: [
        { id: 'a', date: '2026-01-01', weightKg: 70 },
        { id: 'b', date: 'bad', weightKg: 70 },
      ],
    });
    const r = parseImport(raw);
    expect(r.ok).toBe(true);
    expect(r.data!.weights).toHaveLength(1);
    expect(r.warnings?.[0]).toContain('体重记录');
  });

  it('CSV 包含中文 BOM 与表头', () => {
    const data = createEmptyData();
    data.weights = [{ id: 'w1', date: '2026-01-01', weightKg: 70, createdAt: '' }];
    const csv = weightsToCsv(data.weights);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('日期');
    expect(csv).toContain('70');
  });

  it('CSV 防御公式注入：以 = 开头的内容被转义', () => {
    const data = createEmptyData();
    data.cardio = [
      {
        id: 'c1',
        date: '2026-01-01',
        exerciseId: 'running',
        durationMin: 30,
        speedKmh: 8,
        weightSnapshotKg: 70,
        note: '=SUM(A1:A9)',
        createdAt: '',
      },
    ];
    const csv = cardioToCsv(data.cardio, data);
    expect(csv).toContain("'=SUM(A1:A9)");
  });

  it('CSV 对含逗号与引号的内容做转义', () => {
    const data = createEmptyData();
    data.weights = [
      { id: 'w1', date: '2026-01-01', weightKg: 70, note: '含,逗号与"引号"', createdAt: '' },
    ];
    const csv = weightsToCsv(data.weights);
    expect(csv).toContain('"含,逗号与""引号"""');
  });
});
