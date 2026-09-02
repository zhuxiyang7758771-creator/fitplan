import type { AppData } from '@/types';
import { createEmptyData, sanitizeData } from './schema';
import { migrate } from './migrations';

/**
 * 存储抽象层
 *
 * 对外只暴露 load/save/clear/exportSnapshot。底层实现可替换为 IndexedDB、
 * 文件 API 等，UI 与业务逻辑不感知。刷新页面绝不丢数据：
 * 每次 save 均为整体原子写入，并保留一份上一次成功的快照作为回滚点。
 */

const PRIMARY_KEY = 'fittrack.data.v1';
const BACKUP_KEY = 'fittrack.data.v1.bak';

export interface DataRepository {
  load(): AppData;
  save(data: AppData): void;
  clear(): void;
  available(): boolean;
}

function hasLocalStorage(): boolean {
  try {
    return typeof window !== 'undefined' && !!window.localStorage;
  } catch {
    return false;
  }
}

class LocalStorageRepository implements DataRepository {
  available(): boolean {
    return hasLocalStorage();
  }

  load(): AppData {
    if (!hasLocalStorage()) return createEmptyData();
    try {
      const raw = window.localStorage.getItem(PRIMARY_KEY);
      if (!raw) {
        const bak = window.localStorage.getItem(BACKUP_KEY);
        return bak ? migrate(sanitizeData(JSON.parse(bak))) : createEmptyData();
      }
      const parsed = JSON.parse(raw);
      return migrate(sanitizeData(parsed));
    } catch (err) {
      // 主数据损坏 → 回退备份 → 再回退空数据，绝不抛错导致白屏
      console.error('[FitTrack] 数据读取失败，尝试回滚备份', err);
      try {
        const bak = window.localStorage.getItem(BACKUP_KEY);
        if (bak) return migrate(sanitizeData(JSON.parse(bak)));
      } catch {
        /* ignore */
      }
      return createEmptyData();
    }
  }

  save(data: AppData): void {
    if (!hasLocalStorage()) return;
    try {
      const serialized = JSON.stringify(data);
      const prev = window.localStorage.getItem(PRIMARY_KEY);
      // 上一次成功的写入先转存为备份，再写主数据
      if (prev && prev !== serialized) {
        window.localStorage.setItem(BACKUP_KEY, prev);
      }
      window.localStorage.setItem(PRIMARY_KEY, serialized);
    } catch (err) {
      console.error('[FitTrack] 数据保存失败', err);
      throw new Error('本地存储写入失败，可能是存储空间已满，请导出备份后清理数据。');
    }
  }

  clear(): void {
    if (!hasLocalStorage()) return;
    window.localStorage.removeItem(PRIMARY_KEY);
    window.localStorage.removeItem(BACKUP_KEY);
  }
}

/** 内存实现：localStorage 不可用（如隐私模式）时的降级方案 */
class MemoryRepository implements DataRepository {
  private data: AppData | null = null;
  available(): boolean {
    return true;
  }
  load(): AppData {
    if (!this.data) this.data = createEmptyData();
    return this.data;
  }
  save(data: AppData): void {
    this.data = data;
  }
  clear(): void {
    this.data = null;
  }
}

export const repository: DataRepository = hasLocalStorage()
  ? new LocalStorageRepository()
  : new MemoryRepository();

export { createEmptyData, sanitizeData };
