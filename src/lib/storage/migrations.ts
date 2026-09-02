import type { AppData } from '@/types';
import { SCHEMA_VERSION } from '@/types';

/**
 * 数据迁移
 *
 * 每次 schemaVersion 递增时，在此追加一个迁移函数。
 * 迁移函数必须幂等，且只做「补齐/转换」，不做删除，确保升级不丢历史数据。
 */

type Migration = (data: AppData) => AppData;

const MIGRATIONS: Record<number, Migration> = {
  // 示例：1 → 2 时为所有记录补充 xxx 字段
  // 2: (data) => ({ ...data, schemaVersion: 2 }),
};

export function migrate(raw: AppData): AppData {
  let data = raw;
  let version = Number.isFinite(data.schemaVersion) ? data.schemaVersion : 1;

  while (version < SCHEMA_VERSION) {
    const next = version + 1;
    const m = MIGRATIONS[next];
    data = m ? m(data) : data;
    version = next;
    data = { ...data, schemaVersion: next };
  }

  return { ...data, schemaVersion: SCHEMA_VERSION };
}

export function needsMigration(data: AppData): boolean {
  return data.schemaVersion < SCHEMA_VERSION;
}
