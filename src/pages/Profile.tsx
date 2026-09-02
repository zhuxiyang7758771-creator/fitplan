import { useState } from 'react';
import { useStore } from '@/store/useStore';
import { calcBmi, bmiCategory, calcBmr } from '@/lib/calc/bmr';
import { calcTdee, ACTIVITY_LABELS } from '@/lib/calc/tdee';
import { safeNumber } from '@/lib/calc/validation';
import { todayKey } from '@/lib/calc/date';
import { Card, Field, Stat, EstimateTag, Segmented } from '@/components/ui';
import { fmtKcal, fmtWeight } from '@/lib/format';
import type { ActivityLevel, Gender } from '@/types';
import { Trash2, Scale } from 'lucide-react';

const ACTIVITY_OPTS: Array<{ label: string; value: ActivityLevel }> = [
  { label: '久坐', value: 'sedentary' },
  { label: '轻度', value: 'light' },
  { label: '中度', value: 'moderate' },
  { label: '高度', value: 'active' },
  { label: '极高', value: 'very_active' },
];

const BMR_OPTS = [
  { label: 'Mifflin-St Jeor', value: 'mifflin' as const },
  { label: 'Katch-McArdle', value: 'katch' as const },
  { label: 'Harris-Benedict', value: 'harris' as const },
];

export default function Profile() {
  const data = useStore((s) => s.data);
  const updateProfile = useStore((s) => s.updateProfile);
  const addWeight = useStore((s) => s.addWeight);
  const delWeight = useStore((s) => s.deleteWeight);
  const p = data.profile;

  const [wDate, setWDate] = useState(todayKey());
  const [wVal, setWVal] = useState('');

  const bmi = calcBmi(p.currentWeightKg, p.heightCm);
  const cat = bmiCategory(bmi);
  const bmr = calcBmr({
    weightKg: p.currentWeightKg,
    heightCm: p.heightCm,
    age: p.age,
    gender: p.gender,
    bodyFatPct: p.bodyFatPct,
    formula: p.bmrFormula,
  });
  const tdee = calcTdee(bmr, p.activityLevel);
  const catColor = { low: '#328ffb', ok: '#10b981', warn: '#f59e0b', high: '#ef4444' }[cat.tone];

  const recent = [...data.weights].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 8);

  const saveWeight = () => {
    const kg = safeNumber(wVal, { min: 20, max: 400 });
    if (kg <= 0) return;
    addWeight({ date: wDate, weightKg: kg });
    setWVal('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Card title="身体指标">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Stat label="BMI" value={bmi || '—'} sub={cat.label} color={catColor} />
          <Stat label="基础代谢 BMR" value={fmtKcal(bmr)} color="#6366f1" />
          <Stat label="每日总消耗 TDEE" value={fmtKcal(tdee)} color="#10b981" sub="活动系数法（参考）" />
          <Stat label="目标体重" value={fmtWeight(p.targetWeightKg)} />
        </div>
        <div className="muted" style={{ fontSize: 11, marginTop: 8 }}>
          BMI/BMR/TDEE 均为估算值，非医学测量 <EstimateTag />
        </div>
      </Card>

      <Card title="身体资料">
        <Segmented<Gender>
          value={p.gender}
          onChange={(v) => updateProfile({ gender: v })}
          options={[{ label: '男', value: 'male' }, { label: '女', value: 'female' }]}
        />
        <div style={{ height: 12 }} />
        <Field label="年龄（岁）">
          <input className="input" type="number" value={p.age} onChange={(e) => updateProfile({ age: Math.round(safeNumber(e.target.value, { min: 10, max: 100 })) })} />
        </Field>
        <Field label="身高（cm）">
          <input className="input" type="number" value={p.heightCm} onChange={(e) => updateProfile({ heightCm: safeNumber(e.target.value, { min: 100, max: 250, precision: 1 }) })} />
        </Field>
        <Field label="当前体重（kg）">
          <input className="input" type="number" value={p.currentWeightKg} onChange={(e) => updateProfile({ currentWeightKg: safeNumber(e.target.value, { min: 20, max: 400, precision: 1 }) })} />
        </Field>
        <Field label="目标体重（kg）">
          <input className="input" type="number" value={p.targetWeightKg} onChange={(e) => updateProfile({ targetWeightKg: safeNumber(e.target.value, { min: 20, max: 400, precision: 1 }) })} />
        </Field>
        <Field label="体脂率（%，选填）" hint="填写后 BMR 可使用 Katch-McArdle 公式">
          <input className="input" type="number" value={p.bodyFatPct ?? ''} placeholder="例如 18" onChange={(e) => updateProfile({ bodyFatPct: e.target.value ? safeNumber(e.target.value, { min: 3, max: 70, precision: 1 }) : undefined })} />
        </Field>
        <Field label={`活动水平（${ACTIVITY_LABELS[p.activityLevel]}）`}>
          <Segmented<ActivityLevel> value={p.activityLevel} onChange={(v) => updateProfile({ activityLevel: v })} options={ACTIVITY_OPTS} />
        </Field>
        <Field label="BMR 公式">
          <Segmented value={p.bmrFormula} onChange={(v) => updateProfile({ bmrFormula: v })} options={BMR_OPTS} />
        </Field>
      </Card>

      <Card title="记录每日体重">
        <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
          <input className="input" type="date" value={wDate} onChange={(e) => setWDate(e.target.value)} style={{ flex: 1 }} />
          <input className="input" type="number" inputMode="decimal" placeholder="体重 kg" value={wVal} onChange={(e) => setWVal(e.target.value)} style={{ flex: 1 }} />
          <button className="btn" style={{ width: 'auto', padding: '10px 14px' }} onClick={saveWeight}><Scale size={16} /></button>
        </div>
        {recent.length === 0 ? (
          <div className="muted" style={{ fontSize: 13 }}>暂无体重记录</div>
        ) : (
          recent.map((w) => (
            <div key={w.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #f0f2f6', paddingTop: 8, marginTop: 4 }}>
              <span style={{ fontWeight: 600 }}>{fmtWeight(w.weightKg)}</span>
              <span className="muted" style={{ fontSize: 12 }}>{w.date}{w.note ? ` · ${w.note}` : ''}</span>
              <button onClick={() => delWeight(w.id)} style={iconBtn}><Trash2 size={15} /></button>
            </div>
          ))
        )}
      </Card>
    </div>
  );
}

const iconBtn: React.CSSProperties = { border: 'none', background: 'transparent', color: '#9aa4b2', padding: 4 };
