/**
 * FitTrack 全局数据类型定义
 * 所有持久化数据结构的唯一真相来源。新增字段请同步更新 SCHEMA_VERSION 与 migrations。
 */

/** 当前数据结构版本号，用于升级迁移 */
export const SCHEMA_VERSION = 1;

export type Gender = 'male' | 'female';

/** 活动水平（用于 TDEE 活动系数法，与 BMR 严格区分） */
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';

export type ExerciseType = 'cardio' | 'strength';

/** 有氧运动参数字段名 */
export type CardioField = 'durationMin' | 'distanceKm' | 'speedKmh' | 'inclinePct' | 'avgHeartRate';

/** 参数元数据：驱动表单动态渲染，避免硬编码 */
export interface FieldMeta {
  key: CardioField;
  label: string;
  unit: string;
  /** 是否为必填项（决定 MET 估算精度） */
  required: boolean;
  step: number;
  min: number;
  max: number;
  placeholder?: string;
}

/** 有氧运动定义（可扩展数据库条目） */
export interface CardioExercise {
  id: string;
  name: string;
  type: 'cardio';
  /** 基准 MET 值（Compendium of Physical Activities） */
  baseMet: number;
  /** 该运动支持录入的参数（字段元数据，驱动表单动态渲染） */
  fields: FieldMeta[];
  /** 是否支持按速度/坡度动态计算 MET */
  metModel?: 'running' | 'walking' | 'cycling' | 'fixed';
  metSource: string;
  icon?: string;
  /** 是否为用户自定义 */
  custom?: boolean;
}

/** 力量训练定义（可扩展数据库条目） */
export interface StrengthExercise {
  id: string;
  name: string;
  type: 'strength';
  /** 主要肌群 */
  muscleGroup: string;
  /** 默认组间休息（秒） */
  defaultRestSec: number;
  /** 默认每组次数 */
  defaultReps: number;
  /** 默认组数 */
  defaultSets: number;
  /** 参考 MET（力量训练热量估算用，按强度分档） */
  metLight: number;
  metModerate: number;
  metVigorous: number;
  custom?: boolean;
}

export type Exercise = CardioExercise | StrengthExercise;

/** 身体资料 */
export interface Profile {
  gender: Gender;
  /** 出生年份计算的年龄；直接存年龄，便于每年更新 */
  age: number;
  heightCm: number;
  currentWeightKg: number;
  targetWeightKg: number;
  /** 体脂率（可选，用于 Katch-McArdle 公式） */
  bodyFatPct?: number;
  activityLevel: ActivityLevel;
  /** BMR 公式偏好 */
  bmrFormula: 'mifflin' | 'katch' | 'harris';
  updatedAt: string;
}

/** 体重记录（一条/天，同日后写覆盖） */
export interface WeightEntry {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  weightKg: number;
  note?: string;
  createdAt: string;
}

/** 有氧运动记录 */
export interface CardioEntry {
  id: string;
  date: string;
  exerciseId: string;
  durationMin: number;
  distanceKm?: number;
  speedKmh?: number;
  inclinePct?: number;
  avgHeartRate?: number;
  /** 记录当时使用的体重快照，保证历史数据可复现不因体重变化而漂移 */
  weightSnapshotKg: number;
  /** 记录当时的 MET 快照，运动库条目变更/删除后仍可复现热量 */
  metSnapshot?: number;
  note?: string;
  createdAt: string;
}

/** 力量训练单组 */
export interface StrengthSet {
  weightKg: number;
  reps: number;
}

/** 力量训练记录 */
export interface StrengthEntry {
  id: string;
  date: string;
  exerciseId: string;
  sets: StrengthSet[];
  restSec: number;
  note?: string;
  weightSnapshotKg: number;
  createdAt: string;
}

/** 目标设置 */
export interface Goals {
  targetWeightKg: number;
  weeklySessions: number;
  weeklyMinutes: number;
  weeklyCalories: number;
  /** 某力量动作目标重量 */
  strengthTarget?: {
    exerciseId: string;
    targetWeightKg: number;
  };
}

export interface Settings {
  /** 单位偏好预留扩展 */
  unit: 'metric' | 'imperial';
  /** 一周起始日：1=周一，0=周日 */
  weekStartsOn: 0 | 1;
  /** 是否在首页显示 TEF（食物热效应） */
  showTef: boolean;
}

/** 应用全量数据（持久化根对象） */
export interface AppData {
  schemaVersion: number;
  profile: Profile;
  weights: WeightEntry[];
  cardio: CardioEntry[];
  strength: StrengthEntry[];
  customExercises: Exercise[];
  goals: Goals;
  settings: Settings;
  meta: {
    createdAt: string;
    lastBackupAt?: string;
  };
}

/** 首页核心指标聚合结果 */
export interface DailySummary {
  date: string;
  weightKg: number;
  bmrKcal: number;
  exerciseKcal: number;
  tefKcal: number;
  /** 今日预计总消耗 = BMR + 运动消耗 + TEF */
  totalKcal: number;
  exerciseMinutes: number;
  sessionCount: number;
  strengthVolumeKg: number;
}

/** 周聚合结果 */
export interface WeekSummary {
  weekStart: string;
  weekEnd: string;
  sessionCount: number;
  exerciseKcal: number;
  exerciseMinutes: number;
  strengthVolumeKg: number;
}

/** 估算标记：所有热量结果必须携带，禁止描述为精确医学数据 */
export interface Estimate {
  value: number;
  isEstimate: true;
}
