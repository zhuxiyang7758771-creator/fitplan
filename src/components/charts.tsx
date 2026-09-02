import {
  AreaChart,
  Area,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import type {
  CaloriePoint,
  WeightPoint,
  WeekPoint,
  VolumePoint,
  ExerciseProgressPoint,
} from '@/lib/calc/stats';
import { Empty } from './ui';

const axisStyle = { fontSize: 11, fill: '#9aa4b2' } as const;
const tooltipStyle = {
  borderRadius: 12,
  border: '1px solid #e3e7ee',
  fontSize: 12,
  boxShadow: '0 8px 32px rgba(16,24,40,0.14)',
} as const;

/** 每日消耗构成（BMR + 运动 + TEF 堆叠面积） */
export function CompositionChart({ data }: { data: CaloriePoint[] }) {
  if (data.length === 0) return <Empty text="暂无数据" />;
  return (
    <ResponsiveContainer width="100%" height={190}>
      <AreaChart data={data} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
        <defs>
          <linearGradient id="gBmr" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6366f1" stopOpacity={0.5} />
            <stop offset="100%" stopColor="#6366f1" stopOpacity={0.1} />
          </linearGradient>
          <linearGradient id="gEx" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f97316" stopOpacity={0.5} />
            <stop offset="100%" stopColor="#f97316" stopOpacity={0.1} />
          </linearGradient>
          <linearGradient id="gTef" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity={0.5} />
            <stop offset="100%" stopColor="#10b981" stopOpacity={0.1} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#eef1f6" vertical={false} />
        <XAxis dataKey="label" tick={axisStyle} minTickGap={28} axisLine={false} tickLine={false} />
        <YAxis tick={axisStyle} axisLine={false} tickLine={false} width={40} />
        <Tooltip contentStyle={tooltipStyle} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Area type="monotone" dataKey="bmr" name="基础代谢" stackId="a" stroke="#6366f1" fill="url(#gBmr)" />
        <Area type="monotone" dataKey="exercise" name="运动消耗" stackId="a" stroke="#f97316" fill="url(#gEx)" />
        <Area type="monotone" dataKey="tef" name="食物热效应" stackId="a" stroke="#10b981" fill="url(#gTef)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/** 体重趋势（无记录日期断开） */
export function WeightTrend({ data }: { data: WeightPoint[] }) {
  const has = data.some((d) => d.weightKg != null);
  if (!has) return <Empty text="暂无体重记录" />;
  return (
    <ResponsiveContainer width="100%" height={190}>
      <LineChart data={data} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#eef1f6" vertical={false} />
        <XAxis dataKey="label" tick={axisStyle} minTickGap={28} axisLine={false} tickLine={false} />
        <YAxis tick={axisStyle} axisLine={false} tickLine={false} width={40} domain={['dataMin - 2', 'dataMax + 2']} />
        <Tooltip contentStyle={tooltipStyle} />
        <Line type="monotone" dataKey="weightKg" name="体重" stroke="#328ffb" strokeWidth={2} dot={false} connectNulls={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

/** 通用柱状图 */
export function BarTrend({
  data,
  xKey,
  dataKey,
  name,
  color,
  unit = '',
}: {
  data: Array<Record<string, number | string>>;
  xKey: string;
  dataKey: string;
  name: string;
  color: string;
  unit?: string;
}) {
  if (data.length === 0) return <Empty text="暂无数据" />;
  return (
    <ResponsiveContainer width="100%" height={190}>
      <BarChart data={data} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#eef1f6" vertical={false} />
        <XAxis dataKey={xKey} tick={axisStyle} minTickGap={20} axisLine={false} tickLine={false} />
        <YAxis tick={axisStyle} axisLine={false} tickLine={false} width={40} />
        <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [`${v}${unit}`, name]} />
        <Bar dataKey={dataKey} name={name} fill={color} radius={[6, 6, 0, 0]} maxBarSize={28} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** 力量动作历史重量变化 */
export function ExerciseTrend({ data }: { data: ExerciseProgressPoint[] }) {
  if (data.length === 0) return <Empty text="该动作暂无记录" />;
  return (
    <ResponsiveContainer width="100%" height={190}>
      <LineChart data={data} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#eef1f6" vertical={false} />
        <XAxis dataKey="label" tick={axisStyle} minTickGap={20} axisLine={false} tickLine={false} />
        <YAxis tick={axisStyle} axisLine={false} tickLine={false} width={40} />
        <Tooltip contentStyle={tooltipStyle} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Line type="monotone" dataKey="maxWeightKg" name="最大重量" stroke="#8b5cf6" strokeWidth={2} dot={{ r: 3 }} />
        <Line type="monotone" dataKey="est1Rm" name="估算 1RM" stroke="#c4b5fd" strokeWidth={2} strokeDasharray="4 3" dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export type { WeekPoint, VolumePoint };
