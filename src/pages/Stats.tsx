import { useMemo, useState } from 'react';
import { useStore } from '@/store/useStore';
import { useExerciseIndex } from '@/store/derived';
import {
  weightSeries,
  calorieSeries,
  weeklySeries,
  strengthVolumeSeries,
  exerciseProgress,
} from '@/lib/calc/stats';
import { STRENGTH_EXERCISES } from '@/data/exercises';
import { Card, Segmented, SectionTitle } from '@/components/ui';
import { CompositionChart, WeightTrend, BarTrend, ExerciseTrend } from '@/components/charts';

const WEEKS: Record<number, number> = { 7: 4, 30: 8, 90: 13 };

export default function Stats() {
  const data = useStore((s) => s.data);
  const idx = useExerciseIndex();
  const [range, setRange] = useState<7 | 30 | 90>(30);
  const [exId, setExId] = useState(STRENGTH_EXERCISES[0]?.id ?? 'squat');

  const weight = useMemo(() => weightSeries(range, data), [range, data]);
  const calorie = useMemo(() => calorieSeries(range, data, idx), [range, data, idx]);
  const weeks = useMemo(() => weeklySeries(WEEKS[range], data, idx), [range, data, idx]);
  const volume = useMemo(() => strengthVolumeSeries(range, data), [range, data]);
  const progress = useMemo(
    () => exerciseProgress(exId, range, data),
    [exId, range, data],
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Segmented<7 | 30 | 90>
        value={range}
        onChange={setRange}
        options={[
          { label: '近 7 天', value: 7 },
          { label: '近 30 天', value: 30 },
          { label: '近 90 天', value: 90 },
        ]}
      />

      <Card title="体重趋势">
        <WeightTrend data={weight} />
      </Card>

      <Card title="每日消耗构成（基础代谢 / 运动 / 食物热效应）">
        <CompositionChart data={calorie} />
      </Card>

      <Card title="每周运动次数">
        <BarTrend data={weeks as unknown as Array<Record<string, number | string>>} xKey="label" dataKey="sessions" name="次数" color="#328ffb" unit=" 次" />
      </Card>

      <Card title="每周运动时长">
        <BarTrend data={weeks as unknown as Array<Record<string, number | string>>} xKey="label" dataKey="minutes" name="分钟" color="#10b981" unit=" 分" />
      </Card>

      <Card title="力量训练总量趋势">
        <BarTrend data={volume as unknown as Array<Record<string, number | string>>} xKey="label" dataKey="volumeKg" name="训练量" color="#8b5cf6" unit=" kg" />
      </Card>

      <Card>
        <SectionTitle>力量动作历史重量</SectionTitle>
        <select className="select" value={exId} onChange={(e) => setExId(e.target.value)} style={{ marginBottom: 10 }}>
          {STRENGTH_EXERCISES.map((e) => (
            <option key={e.id} value={e.id}>{e.name}</option>
          ))}
        </select>
        <ExerciseTrend data={progress} />
        <div className="muted" style={{ fontSize: 11, marginTop: 6 }}>
          1RM 为 Epley 公式估算，仅作趋势参考
        </div>
      </Card>
    </div>
  );
}
