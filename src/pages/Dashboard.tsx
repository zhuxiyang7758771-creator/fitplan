import { useMemo } from 'react';
import { useStore } from '@/store/useStore';
import { useExerciseIndex } from '@/store/derived';
import { calcDailySummary, calcWeekSummary, calorieSeries } from '@/lib/calc/stats';
import { calcBmi, bmiCategory } from '@/lib/calc/bmr';
import { todayKey } from '@/lib/calc/date';
import { CompositionChart } from '@/components/charts';
import { Card, Stat, EstimateTag, SectionTitle } from '@/components/ui';
import { fmtKcal, fmtWeight, fmtMinutes } from '@/lib/format';
import { Flame, TrendingUp, Footprints, Activity } from 'lucide-react';

export default function Dashboard() {
  const data = useStore((s) => s.data);
  const idx = useExerciseIndex();
  const today = todayKey();

  const summary = useMemo(() => calcDailySummary(today, data, idx), [today, data, idx]);
  const week = useMemo(() => calcWeekSummary(today, data, idx), [today, data, idx]);
  const composition = useMemo(() => calorieSeries(14, data, idx, today), [data, idx, today]);

  const bmi = calcBmi(data.profile.currentWeightKg, data.profile.heightCm);
  const cat = bmiCategory(bmi);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* 总消耗英雄区 */}
      <Card>
        <div className="label">今日预计总消耗</div>
        <div style={{ fontSize: 38, fontWeight: 800, color: '#10b981', lineHeight: 1.05 }}>
          {fmtKcal(summary.totalKcal)}
        </div>
        <div style={{ display: 'flex', gap: 14, marginTop: 10, flexWrap: 'wrap' }}>
          <span className="chip" style={{ background: '#eef2ff', color: '#6366f1' }}>
            基础代谢 {fmtKcal(summary.bmrKcal)}
          </span>
          <span className="chip" style={{ background: '#fff3e8', color: '#f97316' }}>
            运动消耗 {fmtKcal(summary.exerciseKcal)}
          </span>
          {data.settings.showTef && (
            <span className="chip" style={{ background: '#e8f8f0', color: '#10b981' }}>
              食物热效应 {fmtKcal(summary.tefKcal)}
            </span>
          )}
        </div>
        <div className="muted" style={{ fontSize: 11, marginTop: 8 }}>
          计算口径：基础代谢 + 运动净消耗 + 食物热效应（TEF）。<EstimateTag />
        </div>
      </Card>

      {/* 核心四卡 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <Card>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Activity size={16} color="#328ffb" />
            <span className="label">今日体重</span>
          </div>
          <div className="value-lg" style={{ marginTop: 4 }}>
            {summary.weightKg ? fmtWeight(summary.weightKg) : '—'}
          </div>
          <div className="muted" style={{ fontSize: 11, marginTop: 2 }}>
            BMI {bmi ? bmi : '—'} · {cat.label}
          </div>
        </Card>
        <Card>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Flame size={16} color="#6366f1" />
            <span className="label">今日 BMR</span>
          </div>
          <div className="value-lg" style={{ marginTop: 4, color: '#6366f1' }}>
            {fmtKcal(summary.bmrKcal)}
          </div>
          <div className="muted" style={{ fontSize: 11, marginTop: 2 }}>
            基础代谢率 <EstimateTag text="估算" />
          </div>
        </Card>
        <Card>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <TrendingUp size={16} color="#f97316" />
            <span className="label">今日运动消耗</span>
          </div>
          <div className="value-lg" style={{ marginTop: 4, color: '#f97316' }}>
            {fmtKcal(summary.exerciseKcal)}
          </div>
          <div className="muted" style={{ fontSize: 11, marginTop: 2 }}>
            {summary.exerciseMinutes} 分钟 · {summary.sessionCount} 次
          </div>
        </Card>
        <Card>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Footprints size={16} color="#10b981" />
            <span className="label">本周运动次数</span>
          </div>
          <div className="value-lg" style={{ marginTop: 4, color: '#10b981' }}>
            {week.sessionCount}
            <span style={{ fontSize: 13, fontWeight: 600 }}> 次</span>
          </div>
          <div className="muted" style={{ fontSize: 11, marginTop: 2 }}>
            本周消耗 {fmtKcal(week.exerciseKcal)}
          </div>
        </Card>
      </div>

      {/* 消耗构成趋势 */}
      <Card title="近 14 天消耗构成">
        <CompositionChart data={composition} />
        <div className="muted" style={{ fontSize: 11, marginTop: 6 }}>
          面积自下而上依次为：基础代谢 / 运动消耗 / 食物热效应
        </div>
      </Card>

      {/* 快捷提示 */}
      <Card>
        <SectionTitle>今日速览</SectionTitle>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <Stat label="今日运动时长" value={fmtMinutes(summary.exerciseMinutes)} />
          <Stat label="今日训练次数" value={`${summary.sessionCount} 次`} />
          <Stat label="本周运动时长" value={fmtMinutes(week.exerciseMinutes)} />
          <Stat label="本周运动消耗" value={fmtKcal(week.exerciseKcal)} color="#f97316" />
        </div>
      </Card>
    </div>
  );
}
