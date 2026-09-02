import { useMemo } from 'react';
import { useStore } from './useStore';
import { buildExerciseIndex } from '@/lib/calc/stats';
import type { ExerciseIndex } from '@/lib/calc/stats';

/** 运动库索引（内置 + 自定义），随自定义运动变化重算 */
export function useExerciseIndex(): ExerciseIndex {
  const custom = useStore((s) => s.data.customExercises);
  return useMemo(() => buildExerciseIndex(custom), [custom]);
}

export function useAppData() {
  return useStore((s) => s.data);
}
