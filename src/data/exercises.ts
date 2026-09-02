import type { CardioExercise, StrengthExercise, FieldMeta, CardioField } from '@/types';

/**
 * 运动数据库（可扩展）
 *
 * MET 数据来源：Ainsworth BE et al. Compendium of Physical Activities（2011 修订版）
 * 有氧运动的速度相关 MET 采用 ACSM 代谢公式推导，详见 docs/FORMULAS.md
 */

const FIELD = {
  duration: {
    key: 'durationMin',
    label: '时长',
    unit: '分钟',
    required: true,
    step: 1,
    min: 0,
    max: 600,
    placeholder: '例如 30',
  },
  distance: {
    key: 'distanceKm',
    label: '距离',
    unit: '公里',
    required: false,
    step: 0.1,
    min: 0,
    max: 300,
    placeholder: '例如 5',
  },
  speed: {
    key: 'speedKmh',
    label: '配速/速度',
    unit: 'km/h',
    required: false,
    step: 0.1,
    min: 0,
    max: 60,
    placeholder: '例如 8',
  },
  incline: {
    key: 'inclinePct',
    label: '坡度',
    unit: '%',
    required: false,
    step: 0.5,
    min: 0,
    max: 40,
    placeholder: '例如 5',
  },
  hr: {
    key: 'avgHeartRate',
    label: '平均心率',
    unit: 'bpm',
    required: false,
    step: 1,
    min: 0,
    max: 260,
    placeholder: '选填',
  },
} satisfies Record<string, FieldMeta>;

export const CARDIO_EXERCISES: CardioExercise[] = [
  {
    id: 'running',
    name: '跑步',
    type: 'cardio',
    baseMet: 9.8,
    metModel: 'running',
    fields: [
      { ...FIELD.duration },
      { ...FIELD.distance },
      { ...FIELD.speed, required: true },
      { ...FIELD.incline },
      { ...FIELD.hr },
    ],
    metSource: 'ACSM 跑步代谢公式（速度 + 坡度）',
  },
  {
    id: 'walking',
    name: '快走',
    type: 'cardio',
    baseMet: 4.3,
    metModel: 'walking',
    fields: [
      { ...FIELD.duration },
      { ...FIELD.distance },
      { ...FIELD.speed, required: true },
      { ...FIELD.incline },
      { ...FIELD.hr },
    ],
    metSource: 'ACSM 步行代谢公式（速度 + 坡度）',
  },
  {
    id: 'hiking',
    name: '爬坡',
    type: 'cardio',
    baseMet: 6.0,
    metModel: 'walking',
    fields: [
      { ...FIELD.duration },
      { ...FIELD.distance },
      { ...FIELD.speed, required: true },
      { ...FIELD.incline, required: true },
      { ...FIELD.hr },
    ],
    metSource: 'ACSM 步行代谢公式（坡度为主要变量）',
  },
  {
    id: 'cycling',
    name: '骑行',
    type: 'cardio',
    baseMet: 8.0,
    metModel: 'cycling',
    fields: [
      { ...FIELD.duration },
      { ...FIELD.distance },
      { ...FIELD.speed, required: true },
      { ...FIELD.hr },
    ],
    metSource: 'Compendium 骑行分档 MET（按速度查表）',
  },
  {
    id: 'jump_rope',
    name: '跳绳',
    type: 'cardio',
    baseMet: 11.8,
    metModel: 'fixed',
    fields: [{ ...FIELD.duration }, { ...FIELD.hr }],
    metSource: 'Compendium code 15551：跳绳中等强度 11.8 MET',
  },
  {
    id: 'swimming',
    name: '游泳',
    type: 'cardio',
    baseMet: 8.3,
    metModel: 'fixed',
    fields: [{ ...FIELD.duration }, { ...FIELD.distance }, { ...FIELD.hr }],
    metSource: 'Compendium code 18320：自由泳中等强度 8.3 MET',
  },
  {
    id: 'elliptical',
    name: '椭圆机',
    type: 'cardio',
    baseMet: 5.0,
    metModel: 'fixed',
    fields: [{ ...FIELD.duration }, { ...FIELD.distance }, { ...FIELD.hr }],
    metSource: 'Compendium code 02050：椭圆机中等强度 5.0 MET',
  },
  {
    id: 'rowing',
    name: '划船机',
    type: 'cardio',
    baseMet: 7.0,
    metModel: 'fixed',
    fields: [{ ...FIELD.duration }, { ...FIELD.distance }, { ...FIELD.speed }, { ...FIELD.hr }],
    metSource: 'Compendium code 02020：划船机 100W 中等强度 7.0 MET',
  },
];

export const STRENGTH_EXERCISES: StrengthExercise[] = [
  {
    id: 'lat_pulldown',
    name: '高位下拉',
    type: 'strength',
    muscleGroup: '背部',
    defaultRestSec: 90,
    defaultReps: 12,
    defaultSets: 4,
    metLight: 3.0,
    metModerate: 5.0,
    metVigorous: 6.0,
  },
  {
    id: 'cable_row',
    name: '绳索划船',
    type: 'strength',
    muscleGroup: '背部',
    defaultRestSec: 90,
    defaultReps: 12,
    defaultSets: 4,
    metLight: 3.0,
    metModerate: 5.0,
    metVigorous: 6.0,
  },
  {
    id: 'squat',
    name: '深蹲',
    type: 'strength',
    muscleGroup: '腿部',
    defaultRestSec: 150,
    defaultReps: 8,
    defaultSets: 4,
    metLight: 3.5,
    metModerate: 5.0,
    metVigorous: 6.0,
  },
  {
    id: 'deadlift',
    name: '硬拉',
    type: 'strength',
    muscleGroup: '全身/后链',
    defaultRestSec: 180,
    defaultReps: 5,
    defaultSets: 4,
    metLight: 3.5,
    metModerate: 5.0,
    metVigorous: 6.0,
  },
  {
    id: 'bench_press',
    name: '卧推',
    type: 'strength',
    muscleGroup: '胸部',
    defaultRestSec: 150,
    defaultReps: 8,
    defaultSets: 4,
    metLight: 3.0,
    metModerate: 5.0,
    metVigorous: 6.0,
  },
  {
    id: 'shoulder_press',
    name: '肩推',
    type: 'strength',
    muscleGroup: '肩部',
    defaultRestSec: 120,
    defaultReps: 10,
    defaultSets: 4,
    metLight: 3.0,
    metModerate: 5.0,
    metVigorous: 6.0,
  },
  {
    id: 'leg_press',
    name: '腿举',
    type: 'strength',
    muscleGroup: '腿部',
    defaultRestSec: 120,
    defaultReps: 12,
    defaultSets: 4,
    metLight: 3.5,
    metModerate: 5.0,
    metVigorous: 6.0,
  },
  {
    id: 'leg_extension',
    name: '腿屈伸',
    type: 'strength',
    muscleGroup: '腿部',
    defaultRestSec: 90,
    defaultReps: 12,
    defaultSets: 3,
    metLight: 3.0,
    metModerate: 5.0,
    metVigorous: 6.0,
  },
  {
    id: 'bicep_curl',
    name: '二头弯举',
    type: 'strength',
    muscleGroup: '手臂',
    defaultRestSec: 60,
    defaultReps: 12,
    defaultSets: 3,
    metLight: 3.0,
    metModerate: 5.0,
    metVigorous: 6.0,
  },
  {
    id: 'triceps_pushdown',
    name: '三头下压',
    type: 'strength',
    muscleGroup: '手臂',
    defaultRestSec: 60,
    defaultReps: 12,
    defaultSets: 3,
    metLight: 3.0,
    metModerate: 5.0,
    metVigorous: 6.0,
  },
];

/** 复合动作（用于相对强度分档阈值区分） */
export const COMPOUND_STRENGTH_IDS = new Set([
  'squat',
  'deadlift',
  'bench_press',
  'shoulder_press',
  'leg_press',
]);

export function findCardioExercise(
  id: string,
  custom: CardioExercise[] = [],
): CardioExercise | undefined {
  return [...CARDIO_EXERCISES, ...custom].find((e) => e.id === id);
}

export function findStrengthExercise(
  id: string,
  custom: StrengthExercise[] = [],
): StrengthExercise | undefined {
  return [...STRENGTH_EXERCISES, ...custom].find((e) => e.id === id);
}

export function getFieldMeta(ex: CardioExercise, key: CardioField): FieldMeta | undefined {
  return ex.fields.find((f) => f.key === key);
}
