import type {
  AppData,
  Profile,
  Goals,
  Settings,
  WeightEntry,
  CardioEntry,
  StrengthEntry,
  Exercise,
  Gender,
  ActivityLevel,
} from '@/types';
import { SCHEMA_VERSION } from '@/types';
import { safeNumber, safeText, uid, HUMAN_RANGES } from '@/lib/calc/validation';

export const DEFAULT_PROFILE: Profile = {
  gender: 'male',
  age: 28,
  heightCm: 172,
  currentWeightKg: 70,
  targetWeightKg: 65,
  bodyFatPct: undefined,
  activityLevel: 'moderate',
  bmrFormula: 'mifflin',
  updatedAt: new Date().toISOString(),
};

export const DEFAULT_GOALS: Goals = {
  targetWeightKg: 65,
  weeklySessions: 4,
  weeklyMinutes: 180,
  weeklyCalories: 1500,
};

export const DEFAULT_SETTINGS: Settings = {
  unit: 'metric',
  weekStartsOn: 1,
  showTef: true,
};

export function createEmptyData(): AppData {
  const now = new Date().toISOString();
  return {
    schemaVersion: SCHEMA_VERSION,
    profile: { ...DEFAULT_PROFILE },
    weights: [],
    cardio: [],
    strength: [],
    customExercises: [],
    goals: { ...DEFAULT_GOALS },
    settings: { ...DEFAULT_SETTINGS },
    meta: { createdAt: now },
  };
}

/* ---------------- 数据清洗 ---------------- */
/**
 * 深度校验并修复任意来源的数据（本地存储 / 导入文件）。
 * 原则：宁可丢弃单条脏记录，也不让异常值污染整个应用。
 */

const GENDERS: Gender[] = ['male', 'female'];
const ACTIVITY_LEVELS: ActivityLevel[] = [
  'sedentary',
  'light',
  'moderate',
  'active',
  'very_active',
];

function sanitizeProfile(raw: unknown): Profile {
  const r = (raw ?? {}) as Partial<Profile>;
  const bf = r.bodyFatPct;
  return {
    gender: GENDERS.includes(r.gender as Gender) ? (r.gender as Gender) : 'male',
    age: Math.round(
      safeNumber(r.age, { ...HUMAN_RANGES.age, fallback: DEFAULT_PROFILE.age }),
    ),
    heightCm: safeNumber(r.heightCm, {
      ...HUMAN_RANGES.heightCm,
      fallback: DEFAULT_PROFILE.heightCm,
      precision: 1,
    }),
    currentWeightKg: safeNumber(r.currentWeightKg, {
      ...HUMAN_RANGES.weightKg,
      fallback: DEFAULT_PROFILE.currentWeightKg,
      precision: 1,
    }),
    targetWeightKg: safeNumber(r.targetWeightKg, {
      ...HUMAN_RANGES.weightKg,
      fallback: DEFAULT_PROFILE.targetWeightKg,
      precision: 1,
    }),
    bodyFatPct:
      bf == null || !Number.isFinite(bf)
        ? undefined
        : safeNumber(bf, { ...HUMAN_RANGES.bodyFatPct, precision: 1 }),
    activityLevel: ACTIVITY_LEVELS.includes(r.activityLevel as ActivityLevel)
      ? (r.activityLevel as ActivityLevel)
      : 'moderate',
    bmrFormula: ['mifflin', 'katch', 'harris'].includes(r.bmrFormula as string)
      ? (r.bmrFormula as Profile['bmrFormula'])
      : 'mifflin',
    updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : new Date().toISOString(),
  };
}

function sanitizeGoals(raw: unknown, fallbackWeight: number): Goals {
  const r = (raw ?? {}) as Partial<Goals>;
  return {
    targetWeightKg: safeNumber(r.targetWeightKg, {
      ...HUMAN_RANGES.weightKg,
      fallback: fallbackWeight,
      precision: 1,
    }),
    weeklySessions: Math.round(safeNumber(r.weeklySessions, { min: 0, max: 21, fallback: 4 })),
    weeklyMinutes: Math.round(safeNumber(r.weeklyMinutes, { min: 0, max: 3000, fallback: 180 })),
    weeklyCalories: Math.round(
      safeNumber(r.weeklyCalories, { min: 0, max: 30000, fallback: 1500 }),
    ),
    strengthTarget:
      r.strengthTarget && typeof r.strengthTarget.exerciseId === 'string'
        ? {
            exerciseId: safeText(r.strengthTarget.exerciseId, 60),
            targetWeightKg: safeNumber(r.strengthTarget.targetWeightKg, {
              ...HUMAN_RANGES.strengthWeightKg,
              precision: 1,
            }),
          }
        : undefined,
  };
}

function sanitizeSettings(raw: unknown): Settings {
  const r = (raw ?? {}) as Partial<Settings>;
  return {
    unit: r.unit === 'imperial' ? 'imperial' : 'metric',
    weekStartsOn: r.weekStartsOn === 0 ? 0 : 1,
    showTef: r.showTef !== false,
  };
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function validDate(v: unknown): string | null {
  return typeof v === 'string' && DATE_RE.test(v) ? v : null;
}

function sanitizeWeights(raw: unknown): WeightEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw
    .map((item) => {
      const r = (item ?? {}) as Partial<WeightEntry>;
      const date = validDate(r.date);
      if (!date) return null;
      return {
        id: safeText(r.id, 40) || uid('w_'),
        date,
        weightKg: safeNumber(r.weightKg, { ...HUMAN_RANGES.weightKg, precision: 1 }),
        note: r.note ? safeText(r.note, 200) : undefined,
        createdAt: typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString(),
      } as WeightEntry;
    })
    .filter((x): x is WeightEntry => x !== null)
    .filter((x) => {
      if (seen.has(x.date)) return false; // 同日去重，保留第一条
      seen.add(x.date);
      return true;
    });
}

function sanitizeCardio(raw: unknown): CardioEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      const r = (item ?? {}) as Partial<CardioEntry>;
      const date = validDate(r.date);
      // 先用宽松区间（min: 0）判定有效性，再 clamp —— 否则 0 会被 min 提升到 1 而「起死回生」
      const rawDuration = safeNumber(r.durationMin, { min: 0, max: HUMAN_RANGES.durationMin.max });
      if (!date || rawDuration <= 0) return null;
      const durationMin = safeNumber(rawDuration, { ...HUMAN_RANGES.durationMin, precision: 1 });
      return {
        id: safeText(r.id, 40) || uid('c_'),
        date,
        exerciseId: safeText(r.exerciseId, 60) || 'running',
        durationMin,
        distanceKm:
          r.distanceKm == null ? undefined : safeNumber(r.distanceKm, { ...HUMAN_RANGES.distanceKm, precision: 2 }),
        speedKmh:
          r.speedKmh == null ? undefined : safeNumber(r.speedKmh, { ...HUMAN_RANGES.speedKmh, precision: 1 }),
        inclinePct:
          r.inclinePct == null ? undefined : safeNumber(r.inclinePct, { ...HUMAN_RANGES.inclinePct, precision: 1 }),
        avgHeartRate:
          r.avgHeartRate == null
            ? undefined
            : Math.round(safeNumber(r.avgHeartRate, { ...HUMAN_RANGES.heartRate })),
        weightSnapshotKg: safeNumber(r.weightSnapshotKg, {
          ...HUMAN_RANGES.weightKg,
          precision: 1,
        }),
        metSnapshot: r.metSnapshot == null ? undefined : safeNumber(r.metSnapshot, { min: 1, max: 23, precision: 1 }),
        note: r.note ? safeText(r.note, 200) : undefined,
        createdAt: typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString(),
      } as CardioEntry;
    })
    .filter((x): x is CardioEntry => x !== null);
}

function sanitizeStrength(raw: unknown): StrengthEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      const r = (item ?? {}) as Partial<StrengthEntry>;
      const date = validDate(r.date);
      if (!date) return null;
      // 同样先宽松判定再做区间 clamp，保证 reps=0 的组被丢弃而不是被提升为 1
      const sets = Array.isArray(r.sets)
        ? r.sets
            .map((s) => {
              const sr = (s ?? {}) as { weightKg?: number; reps?: number };
              const rawReps = safeNumber(sr.reps, { min: 0, max: HUMAN_RANGES.reps.max });
              return {
                weightKg: safeNumber(sr.weightKg, {
                  ...HUMAN_RANGES.strengthWeightKg,
                  precision: 1,
                }),
                rawReps,
                reps: Math.round(safeNumber(rawReps, { ...HUMAN_RANGES.reps })),
              };
            })
            .filter((s) => s.rawReps > 0)
            .map(({ weightKg, reps }) => ({ weightKg, reps }))
        : [];
      if (sets.length === 0) return null;
      return {
        id: safeText(r.id, 40) || uid('s_'),
        date,
        exerciseId: safeText(r.exerciseId, 60) || 'squat',
        sets,
        restSec: Math.round(safeNumber(r.restSec, { ...HUMAN_RANGES.restSec, fallback: 90 })),
        note: r.note ? safeText(r.note, 200) : undefined,
        weightSnapshotKg: safeNumber(r.weightSnapshotKg, {
          ...HUMAN_RANGES.weightKg,
          precision: 1,
        }),
        createdAt: typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString(),
      } as StrengthEntry;
    })
    .filter((x): x is StrengthEntry => x !== null);
}

function sanitizeExercises(raw: unknown): Exercise[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      const r = (item ?? {}) as Partial<Exercise> & { type?: string };
      const id = safeText(r.id, 60);
      const name = safeText((r as { name?: string }).name, 40);
      if (!id || !name) return null;
      if (r.type === 'cardio') {
        return {
          ...(r as object),
          id,
          name,
          type: 'cardio',
          baseMet: safeNumber((r as { baseMet?: number }).baseMet, { min: 1, max: 23, fallback: 6, precision: 1 }),
          metModel: 'fixed',
          fields: [],
          metSource: '用户自定义',
          custom: true,
        } as Exercise;
      }
      if (r.type === 'strength') {
        return {
          ...(r as object),
          id,
          name,
          type: 'strength',
          muscleGroup: safeText((r as { muscleGroup?: string }).muscleGroup, 20) || '自定义',
          defaultRestSec: Math.round(safeNumber((r as { defaultRestSec?: number }).defaultRestSec, { min: 0, max: 600, fallback: 90 })),
          defaultReps: Math.round(safeNumber((r as { defaultReps?: number }).defaultReps, { min: 1, max: 100, fallback: 10 })),
          defaultSets: Math.round(safeNumber((r as { defaultSets?: number }).defaultSets, { min: 1, max: 20, fallback: 3 })),
          metLight: 3,
          metModerate: 5,
          metVigorous: 6,
          custom: true,
        } as Exercise;
      }
      return null;
    })
    .filter((x): x is Exercise => x !== null);
}

/** 将任意来源的数据清洗为合法的 AppData */
export function sanitizeData(raw: unknown): AppData {
  const r = (raw ?? {}) as Partial<AppData>;
  const profile = sanitizeProfile(r.profile);
  return {
    schemaVersion: safeNumber(r.schemaVersion, { min: 1, max: 999, fallback: SCHEMA_VERSION }),
    profile,
    weights: sanitizeWeights(r.weights),
    cardio: sanitizeCardio(r.cardio),
    strength: sanitizeStrength(r.strength),
    customExercises: sanitizeExercises(r.customExercises),
    goals: sanitizeGoals(r.goals, profile.targetWeightKg),
    settings: sanitizeSettings(r.settings),
    meta: {
      createdAt: typeof r.meta?.createdAt === 'string' ? r.meta.createdAt : new Date().toISOString(),
      lastBackupAt: typeof r.meta?.lastBackupAt === 'string' ? r.meta.lastBackupAt : undefined,
    },
  };
}
