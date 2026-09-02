import { useMemo, useState } from 'react';
import { useStore } from '@/store/useStore';
import { CARDIO_EXERCISES, STRENGTH_EXERCISES } from '@/data/exercises';
import { calcCardioCalories } from '@/lib/calc/met';
import { estimateStrength, calcVolume, TIER_LABELS } from '@/lib/calc/strength';
import { effectiveWeightOnDate } from '@/lib/calc/stats';
import { todayKey } from '@/lib/calc/date';
import { uid, safeNumber } from '@/lib/calc/validation';
import { Card, Field, EstimateTag } from '@/components/ui';
import { fmtKcal, fmtMinutes } from '@/lib/format';
import type { CardioEntry, StrengthEntry, StrengthSet } from '@/types';
import { Plus, Trash2, Check } from 'lucide-react';

function defaultSets(ex: (typeof STRENGTH_EXERCISES)[number] | undefined): StrengthSet[] {
  if (!ex) return [{ weightKg: 0, reps: 10 }];
  return Array.from({ length: ex.defaultSets }, () => ({ weightKg: 0, reps: ex.defaultReps }));
}

/* ---------------- 有氧 ---------------- */
export function CardioForm({ editEntry, onClose }: { editEntry?: CardioEntry; onClose?: () => void }) {
  const data = useStore((s) => s.data);
  const addCardio = useStore((s) => s.addCardio);
  const updateCardio = useStore((s) => s.updateCardio);

  const customCardio = data.customExercises.filter((e) => e.type === 'cardio');
  const list = [...CARDIO_EXERCISES, ...customCardio];

  const [date, setDate] = useState(editEntry?.date ?? todayKey());
  const [exerciseId, setExerciseId] = useState(editEntry?.exerciseId ?? list[0]?.id ?? 'running');
  const ex = list.find((e) => e.id === exerciseId) ?? list[0];
  const [values, setValues] = useState<Record<string, string>>(() => {
    const v: Record<string, string> = {};
    if (editEntry && ex) ex.fields.forEach((f) => {
      const val = (editEntry as unknown as Record<string, unknown>)[f.key];
      if (val != null) v[f.key] = String(val);
    });
    return v;
  });
  const [note, setNote] = useState(editEntry?.note ?? '');
  const [done, setDone] = useState(false);

  const weight = effectiveWeightOnDate(date, data) || data.profile.currentWeightKg;
  const preview = useMemo(() => {
    const duration = safeNumber(values.durationMin, { min: 0 });
    if (!ex || duration <= 0) return null;
    return calcCardioCalories({
      exercise: ex,
      weightKg: weight,
      durationMin: duration,
      speedKmh: values.speedKmh ? safeNumber(values.speedKmh) : undefined,
      inclinePct: values.inclinePct ? safeNumber(values.inclinePct) : undefined,
    });
  }, [ex, weight, values]);

  const submit = () => {
    const duration = safeNumber(values.durationMin, { min: 0 });
    if (!ex || duration <= 0) return;
    const input = {
      date,
      exerciseId: ex.id,
      durationMin: duration,
      distanceKm: values.distanceKm ? safeNumber(values.distanceKm) : undefined,
      speedKmh: values.speedKmh ? safeNumber(values.speedKmh) : undefined,
      inclinePct: values.inclinePct ? safeNumber(values.inclinePct) : undefined,
      avgHeartRate: values.avgHeartRate ? safeNumber(values.avgHeartRate) : undefined,
      note: note.trim() || undefined,
    };
    if (editEntry) updateCardio(editEntry.id, input);
    else addCardio(input);
    if (onClose) onClose();
    else {
      setValues({});
      setNote('');
      setDone(true);
      setTimeout(() => setDone(false), 1800);
    }
  };

  return (
    <Card>
      <Field label="日期">
        <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </Field>
      <Field label="运动项目">
        <select className="select" value={exerciseId} onChange={(e) => { setExerciseId(e.target.value); setValues({}); }}>
          {list.map((e) => (
            <option key={e.id} value={e.id}>{e.name}</option>
          ))}
        </select>
      </Field>
      {ex?.fields.map((f) => (
        <Field key={f.key} label={`${f.label}${f.required ? '' : '（选填）'}`} hint={f.placeholder ? `例如 ${f.placeholder}` : undefined}>
          <input
            className="input"
            type="number"
            inputMode="decimal"
            step={f.step}
            placeholder={f.placeholder}
            value={values[f.key] ?? ''}
            onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
          />
        </Field>
      ))}
      <Field label="备注（选填）">
        <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="例如 晨跑、状态不错" />
      </Field>
      {preview && (
        <div className="card" style={{ background: '#fff3e8', marginBottom: 12, boxShadow: 'none' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span className="label">预计消耗（净）</span>
            <span style={{ fontWeight: 800, fontSize: 22, color: '#f97316' }}>{fmtKcal(preview.netKcal)}</span>
          </div>
          <div className="muted" style={{ fontSize: 11, marginTop: 4 }}>
            MET {preview.met} · 含基础代谢部分 {fmtKcal(preview.grossKcal)}（不与 BMR 重复相加） <EstimateTag text="估算" />
          </div>
        </div>
      )}
      <button className="btn" onClick={submit} disabled={!preview}>
        {editEntry ? <><Check size={18} /> 保存修改</> : done ? <><Check size={18} /> 已添加</> : <><Plus size={18} /> 添加有氧记录</>}
      </button>
    </Card>
  );
}

/* ---------------- 力量 ---------------- */
export function StrengthForm({ editEntry, onClose }: { editEntry?: StrengthEntry; onClose?: () => void }) {
  const data = useStore((s) => s.data);
  const addStrength = useStore((s) => s.addStrength);
  const updateStrength = useStore((s) => s.updateStrength);
  const addCustom = useStore((s) => s.addCustomExercise);

  const customStrength = data.customExercises.filter((e) => e.type === 'strength');
  const list = [...STRENGTH_EXERCISES, ...customStrength];

  const [date, setDate] = useState(editEntry?.date ?? todayKey());
  const [exerciseId, setExerciseId] = useState(editEntry?.exerciseId ?? list[0]?.id ?? 'squat');
  const ex = list.find((e) => e.id === exerciseId) ?? list[0];
  const [sets, setSets] = useState<StrengthSet[]>(
    editEntry?.sets ? editEntry.sets.map((s) => ({ ...s })) : defaultSets(ex),
  );
  const [restSec, setRestSec] = useState(
    editEntry?.restSec ?? (ex?.type === 'strength' ? (ex as { defaultRestSec: number }).defaultRestSec : 90),
  );
  const [note, setNote] = useState(editEntry?.note ?? '');
  const [done, setDone] = useState(false);
  const [showCustom, setShowCustom] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customMuscle, setCustomMuscle] = useState('');

  const onSelect = (id: string) => {
    setExerciseId(id);
    const found = list.find((e) => e.id === id);
    if (found && found.type === 'strength') {
      setSets(defaultSets(found));
      setRestSec(found.defaultRestSec);
    }
  };

  const weight = effectiveWeightOnDate(date, data) || data.profile.currentWeightKg;
  const preview = useMemo(() => {
    if (!ex || ex.type !== 'strength' || sets.length === 0) return null;
    return estimateStrength({ exercise: ex, sets, restSec, bodyWeightKg: weight });
  }, [ex, sets, restSec, weight]);

  const updateSet = (i: number, patch: Partial<StrengthSet>) =>
    setSets((s) => s.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const addSet = () =>
    setSets((s) => [...s, { weightKg: s[s.length - 1]?.weightKg ?? 0, reps: ex?.type === 'strength' ? (ex as { defaultReps: number }).defaultReps : 10 }]);
  const removeSet = (i: number) => setSets((s) => s.filter((_, j) => j !== i));

  const submit = () => {
    if (!ex || ex.type !== 'strength' || sets.length === 0) return;
    const valid = sets.filter((s) => s.reps > 0 && s.weightKg > 0);
    if (valid.length === 0) return;
    const input = { date, exerciseId: ex.id, sets: valid, restSec, note: note.trim() || undefined };
    if (editEntry) updateStrength({ id: editEntry.id, ...input });
    else addStrength(input);
    if (onClose) onClose();
    else {
      setSets(defaultSets(ex));
      setNote('');
      setDone(true);
      setTimeout(() => setDone(false), 1800);
    }
  };

  const addCustomExercise = () => {
    const name = customName.trim();
    if (!name) return;
    const id = 'custom_' + uid('');
    addCustom({
      id,
      name,
      type: 'strength',
      muscleGroup: customMuscle.trim() || '自定义',
      defaultRestSec: 90,
      defaultReps: 10,
      defaultSets: 3,
      metLight: 3,
      metModerate: 5,
      metVigorous: 6,
      custom: true,
    });
    onSelect(id);
    setCustomName('');
    setCustomMuscle('');
    setShowCustom(false);
  };

  return (
    <Card>
      <Field label="日期">
        <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </Field>
      <Field label="训练动作">
        <select className="select" value={exerciseId} onChange={(e) => onSelect(e.target.value)}>
          {list.map((e) => (
            <option key={e.id} value={e.id}>{e.name}{e.custom ? '（自定义）' : ''}</option>
          ))}
        </select>
      </Field>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '4px 0 8px' }}>
        <span className="label">组次（重量 × 次数）</span>
        <button type="button" className="chip chip-active" onClick={addSet} style={{ border: 'none' }}>+ 加一组</button>
      </div>
      {sets.map((s, i) => (
        <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
          <span className="muted" style={{ fontSize: 12, width: 28 }}>{i + 1}.</span>
          <input className="input" style={{ flex: 1 }} type="number" inputMode="decimal" placeholder="重量kg" value={s.weightKg || ''} onChange={(e) => updateSet(i, { weightKg: safeNumber(e.target.value) })} />
          <span className="muted">×</span>
          <input className="input" style={{ flex: 1 }} type="number" inputMode="numeric" placeholder="次数" value={s.reps || ''} onChange={(e) => updateSet(i, { reps: Math.round(safeNumber(e.target.value, { min: 0 })) })} />
          {sets.length > 1 && (
            <button type="button" onClick={() => removeSet(i)} aria-label="删除组" style={iconBtn}><Trash2 size={16} /></button>
          )}
        </div>
      ))}

      <Field label="组间休息（秒）">
        <input className="input" type="number" inputMode="numeric" value={restSec} onChange={(e) => setRestSec(Math.round(safeNumber(e.target.value, { min: 0 })))} />
      </Field>
      <Field label="备注（选填）">
        <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="例如 力竭、加重" />
      </Field>

      <button type="button" className="btn btn-ghost" style={{ marginBottom: 10 }} onClick={() => setShowCustom((v) => !v)}>
        {showCustom ? '收起自定义' : '＋ 自定义训练动作'}
      </button>
      {showCustom && (
        <div className="card" style={{ background: '#f7f9fc', boxShadow: 'none', marginBottom: 12 }}>
          <Field label="动作名称">
            <input className="input" value={customName} onChange={(e) => setCustomName(e.target.value)} placeholder="例如 臀桥" />
          </Field>
          <Field label="主要肌群（选填）">
            <input className="input" value={customMuscle} onChange={(e) => setCustomMuscle(e.target.value)} placeholder="例如 臀部" />
          </Field>
          <button className="btn btn-ghost" onClick={addCustomExercise}>保存动作</button>
        </div>
      )}

      {preview && (
        <div className="card" style={{ background: '#f3effe', marginBottom: 12, boxShadow: 'none' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span className="label">训练量</span>
            <span style={{ fontWeight: 700 }}>{calcVolume(sets.filter((s) => s.reps > 0 && s.weightKg > 0))} kg</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
            <span className="label">预计时长</span>
            <span style={{ fontWeight: 700 }}>{fmtMinutes(preview.totalMin)}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
            <span className="label">强度 / 消耗（净）</span>
            <span style={{ fontWeight: 700, color: '#8b5cf6' }}>{TIER_LABELS[preview.tier]} · {fmtKcal(preview.netKcal)}</span>
          </div>
          <div className="muted" style={{ fontSize: 11, marginTop: 4 }}>
            力量消耗采用分段间歇模型，与有氧 MET 口径不同 <EstimateTag text="估算" />
          </div>
        </div>
      )}

      <button className="btn" onClick={submit} disabled={!preview}>
        {editEntry ? <><Check size={18} /> 保存修改</> : done ? <><Check size={18} /> 已添加</> : <><Plus size={18} /> 添加力量记录</>}
      </button>
    </Card>
  );
}

const iconBtn: React.CSSProperties = { border: 'none', background: 'transparent', color: '#9aa4b2', padding: 4 };
