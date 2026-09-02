import { create } from 'zustand';
import type {
  AppData,
  Profile,
  Goals,
  Settings,
  WeightEntry,
  CardioEntry,
  StrengthEntry,
  Exercise,
  StrengthSet,
} from '@/types';
import { repository, createEmptyData } from '@/lib/storage/repository';
import { calcCardioMet } from '@/lib/calc/met';
import { effectiveWeightOnDate } from '@/lib/calc/stats';
import { uid } from '@/lib/calc/validation';
import { todayKey } from '@/lib/calc/date';
import { findCardioExercise } from '@/data/exercises';

interface StoreState {
  data: AppData;
  loaded: boolean;
  load: () => void;
  /** 整体覆盖（导入 / 重置） */
  replaceData: (data: AppData) => void;
  resetData: () => void;

  updateProfile: (patch: Partial<Profile>) => void;
  updateGoals: (patch: Partial<Goals>) => void;
  updateSettings: (patch: Partial<Settings>) => void;

  addWeight: (input: { date: string; weightKg: number; note?: string }) => void;
  deleteWeight: (id: string) => void;

  addCardio: (input: Omit<CardioEntry, 'id' | 'createdAt' | 'weightSnapshotKg' | 'metSnapshot'> & {
    metSnapshot?: number;
  }) => void;
  updateCardio: (
    id: string,
    input: Omit<CardioEntry, 'id' | 'createdAt' | 'weightSnapshotKg' | 'metSnapshot'> & {
      metSnapshot?: number;
    },
  ) => void;
  deleteCardio: (id: string) => void;

  addStrength: (input: Omit<StrengthEntry, 'id' | 'createdAt' | 'weightSnapshotKg'>) => void;
  updateStrength: (input: Omit<StrengthEntry, 'id' | 'createdAt' | 'weightSnapshotKg'> & { id: string }) => void;
  deleteStrength: (id: string) => void;

  addCustomExercise: (ex: Exercise) => void;
  deleteCustomExercise: (id: string) => void;
}

function persist(data: AppData): void {
  try {
    repository.save(data);
  } catch (err) {
    // 存储失败不应让 UI 崩溃，交由调用方提示
    console.error('[FitTrack] 保存失败', err);
    throw err;
  }
}

export const useStore = create<StoreState>((set, get) => ({
  data: createEmptyData(),
  loaded: false,

  load: () => {
    const data = repository.load();
    set({ data, loaded: true });
  },

  replaceData: (data) => {
    persist(data);
    set({ data });
  },

  resetData: () => {
    repository.clear();
    const data = createEmptyData();
    set({ data });
  },

  updateProfile: (patch) => {
    const data = get().data;
    const next: AppData = {
      ...data,
      profile: { ...data.profile, ...patch, updatedAt: new Date().toISOString() },
    };
    persist(next);
    set({ data: next });
  },

  updateGoals: (patch) => {
    const data = get().data;
    const next: AppData = { ...data, goals: { ...data.goals, ...patch } };
    persist(next);
    set({ data: next });
  },

  updateSettings: (patch) => {
    const data = get().data;
    const next: AppData = { ...data, settings: { ...data.settings, ...patch } };
    persist(next);
    set({ data: next });
  },

  addWeight: ({ date, weightKg, note }) => {
    const data = get().data;
    const others = data.weights.filter((w) => w.date !== date);
    const entry: WeightEntry = {
      id: uid('w_'),
      date,
      weightKg,
      note: note?.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    const next: AppData = { ...data, weights: [...others, entry].sort((a, b) => (a.date < b.date ? 1 : -1)) };
    persist(next);
    set({ data: next });
  },

  deleteWeight: (id) => {
    const data = get().data;
    const next: AppData = { ...data, weights: data.weights.filter((w) => w.id !== id) };
    persist(next);
    set({ data: next });
  },

  addCardio: (input) => {
    const data = get().data;
    const def = findCardioExercise(input.exerciseId, data.customExercises.filter((e) => e.type === 'cardio') as never);
    const weight = effectiveWeightOnDate(input.date, data) || data.profile.currentWeightKg;
    const metSnapshot = def
      ? calcCardioMet({ exercise: def, speedKmh: input.speedKmh, inclinePct: input.inclinePct })
      : input.metSnapshot;
    const entry: CardioEntry = {
      ...input,
      id: uid('c_'),
      weightSnapshotKg: Math.round(weight * 10) / 10,
      metSnapshot,
      createdAt: new Date().toISOString(),
    };
    const next: AppData = { ...data, cardio: [...data.cardio, entry] };
    persist(next);
    set({ data: next });
  },

  deleteCardio: (id) => {
    const data = get().data;
    const next: AppData = { ...data, cardio: data.cardio.filter((c) => c.id !== id) };
    persist(next);
    set({ data: next });
  },

  updateCardio: (id, input) => {
    const data = get().data;
    const idx = data.cardio.findIndex((e) => e.id === id);
    if (idx < 0) return;
    const old = data.cardio[idx];
    const def = findCardioExercise(input.exerciseId, data.customExercises.filter((e) => e.type === 'cardio') as never);
    const weight = effectiveWeightOnDate(input.date, data) || data.profile.currentWeightKg;
    const metSnapshot = def
      ? calcCardioMet({ exercise: def, speedKmh: input.speedKmh, inclinePct: input.inclinePct })
      : input.metSnapshot;
    const updated: CardioEntry = {
      ...old,
      ...input,
      weightSnapshotKg: Math.round(weight * 10) / 10,
      metSnapshot,
      createdAt: old.createdAt,
    };
    const next: AppData = { ...data, cardio: data.cardio.map((e, i) => (i === idx ? updated : e)) };
    persist(next);
    set({ data: next });
  },

  addStrength: (input) => {
    const data = get().data;
    const weight = effectiveWeightOnDate(input.date, data) || data.profile.currentWeightKg;
    const entry: StrengthEntry = {
      ...input,
      id: uid('s_'),
      weightSnapshotKg: Math.round(weight * 10) / 10,
      createdAt: new Date().toISOString(),
    };
    const next: AppData = { ...data, strength: [...data.strength, entry] };
    persist(next);
    set({ data: next });
  },

  deleteStrength: (id) => {
    const data = get().data;
    const next: AppData = { ...data, strength: data.strength.filter((s) => s.id !== id) };
    persist(next);
    set({ data: next });
  },

  updateStrength: (input) => {
    const data = get().data;
    const idx = data.strength.findIndex((e) => e.id === input.id);
    if (idx < 0) return;
    const old = data.strength[idx];
    const weight = effectiveWeightOnDate(input.date, data) || data.profile.currentWeightKg;
    const { id: _id, ...rest } = input;
    void _id;
    const updated: StrengthEntry = {
      ...old,
      ...rest,
      weightSnapshotKg: Math.round(weight * 10) / 10,
      createdAt: old.createdAt,
    };
    const next: AppData = { ...data, strength: data.strength.map((e, i) => (i === idx ? updated : e)) };
    persist(next);
    set({ data: next });
  },

  addCustomExercise: (ex) => {
    const data = get().data;
    // 内置已存在同名 id 则忽略
    const exists = [...data.customExercises].some((e) => e.id === ex.id);
    if (exists) return;
    const next: AppData = { ...data, customExercises: [...data.customExercises, ex] };
    persist(next);
    set({ data: next });
  },

  deleteCustomExercise: (id) => {
    const data = get().data;
    const next: AppData = {
      ...data,
      customExercises: data.customExercises.filter((e) => e.id !== id),
    };
    persist(next);
    set({ data: next });
  },
}));

/** 便捷 Hook：派生某日体重快照（无记录回退当前体重） */
export function useEffectiveWeight(date: string): number {
  return useStore((s) => effectiveWeightOnDate(date, s.data) || s.data.profile.currentWeightKg);
}

export { todayKey };
export type { StrengthSet };
