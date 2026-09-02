import { useMemo, useState } from 'react';
import { useStore } from '@/store/useStore';
import { useExerciseIndex } from '@/store/derived';
import {
  cardioNetKcal,
  strengthEstimate,
} from '@/lib/calc/stats';
import { calcVolume } from '@/lib/calc/strength';
import { findCardioExercise, findStrengthExercise } from '@/data/exercises';
import { monthGrid, displayDate, displayWeekday, todayKey, lastNDaysKeys } from '@/lib/calc/date';
import { Card, Segmented, Empty } from '@/components/ui';
import { Modal } from '@/components/Modal';
import { CardioForm, StrengthForm } from '@/components/WorkoutForm';
import { fmtKcal } from '@/lib/format';
import type { CardioEntry, StrengthEntry } from '@/types';
import { ChevronLeft, ChevronRight, Trash2, Pencil, Dumbbell, Flame } from 'lucide-react';

const WEEK_LABELS = ['一', '二', '三', '四', '五', '六', '日'];

export default function History() {
  const data = useStore((s) => s.data);
  const idx = useExerciseIndex();
  const today = todayKey();

  const [range, setRange] = useState<7 | 30 | 90>(30);
  const [sel, setSel] = useState(today);
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());

  const daysWithData = useMemo(() => {
    const set = new Set<string>();
    data.cardio.forEach((e) => set.add(e.date));
    data.strength.forEach((e) => set.add(e.date));
    return set;
  }, [data]);

  const rangeDays = useMemo(() => lastNDaysKeys(range, today), [range, today]);
  const rangeStats = useMemo(() => {
    let sessions = 0;
    let kcal = 0;
    rangeDays.forEach((d) => {
      data.cardio.filter((e) => e.date === d).forEach((e) => { sessions++; kcal += cardioNetKcal(e, idx); });
      data.strength.filter((e) => e.date === d).forEach((e) => { sessions++; kcal += strengthEstimate(e, idx).netKcal; });
    });
    return { sessions, kcal: Math.round(kcal) };
  }, [rangeDays, data, idx]);

  const grid = monthGrid(year, month);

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
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <span className="label">近 {range} 天</span>
          <span style={{ fontWeight: 700 }}>{rangeStats.sessions} 次 · {fmtKcal(rangeStats.kcal)}</span>
        </div>
      </Card>

      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <button className="chip" onClick={() => setMonth((m) => (m === 0 ? (setYear(y => y - 1), 11) : m - 1))} style={{ border: 'none' }}>
            <ChevronLeft size={16} />
          </button>
          <span style={{ fontWeight: 700 }}>{year} 年 {month + 1} 月</span>
          <button className="chip" onClick={() => setMonth((m) => (m === 11 ? (setYear(y => y + 1), 0) : m + 1))} style={{ border: 'none' }}>
            <ChevronRight size={16} />
          </button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: 4, textAlign: 'center' }}>
          {WEEK_LABELS.map((w) => (
            <div key={w} className="muted" style={{ fontSize: 11, padding: '4px 0' }}>{w}</div>
          ))}
          {grid.map((d, i) => {
            if (!d) return <div key={i} />;
            const has = daysWithData.has(d);
            const isSel = d === sel;
            return (
              <button
                key={d}
                onClick={() => setSel(d)}
                style={{
                  border: 'none',
                  borderRadius: 10,
                  padding: '6px 0',
                  fontSize: 13,
                  background: isSel ? '#328ffb' : has ? '#eef4ff' : 'transparent',
                  color: isSel ? '#fff' : '#1a1d23',
                  position: 'relative',
                }}
              >
                {Number(d.slice(8))}
                {has && <span style={{ position: 'absolute', bottom: 3, left: '50%', transform: 'translateX(-50%)', width: 4, height: 4, borderRadius: 999, background: isSel ? '#fff' : '#328ffb' }} />}
              </button>
            );
          })}
        </div>
      </Card>

      <DayDetail date={sel} data={data} idx={idx} />
    </div>
  );
}

function DayDetail({
  date,
  data,
  idx,
}: {
  date: string;
  data: ReturnType<typeof useStore.getState>['data'];
  idx: ReturnType<typeof useExerciseIndex>;
}) {
  const delCardio = useStore((s) => s.deleteCardio);
  const delStrength = useStore((s) => s.deleteStrength);
  const [edit, setEdit] = useState<{ type: 'cardio' | 'strength'; entry: CardioEntry | StrengthEntry } | null>(null);

  const cardio = data.cardio.filter((e) => e.date === date);
  const strength = data.strength.filter((e) => e.date === date);

  const kcal =
    cardio.reduce((s, e) => s + cardioNetKcal(e, idx), 0) +
    strength.reduce((s, e) => s + strengthEstimate(e, idx).netKcal, 0);
  const vol = Math.round(strength.reduce((s, e) => s + calcVolume(e.sets), 0));

  return (
    <Card title={`${displayDate(date)} · ${displayWeekday(date)}`}>
      {cardio.length === 0 && strength.length === 0 ? (
        <Empty text="这一天没有训练记录" />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', gap: 14 }}>
            <span className="chip" style={{ background: '#fff3e8', color: '#f97316' }}>消耗 {fmtKcal(kcal)}</span>
            {vol > 0 && <span className="chip" style={{ background: '#f3effe', color: '#8b5cf6' }}>训练量 {vol} kg</span>}
          </div>

          {cardio.map((e) => {
            const def = findCardioExercise(e.exerciseId, data.customExercises.filter((x) => x.type === 'cardio') as never);
            return (
              <div key={e.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #f0f2f6', paddingTop: 8 }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{def?.name ?? '有氧'} <Flame size={12} color="#f97316" /></div>
                  <div className="muted" style={{ fontSize: 12 }}>{e.durationMin} 分 · {fmtKcal(cardioNetKcal(e, idx))}</div>
                </div>
                <div style={{ display: 'flex', gap: 2 }}>
                  <button onClick={() => setEdit({ type: 'cardio', entry: e })} aria-label="编辑" style={iconBtn}><Pencil size={15} /></button>
                  <button onClick={() => delCardio(e.id)} aria-label="删除" style={iconBtn}><Trash2 size={15} /></button>
                </div>
              </div>
            );
          })}

          {strength.map((e) => {
            const def = findStrengthExercise(e.exerciseId, data.customExercises.filter((x) => x.type === 'strength') as never);
            const est = strengthEstimate(e, idx);
            return (
              <div key={e.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #f0f2f6', paddingTop: 8 }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{def?.name ?? '力量'} <Dumbbell size={12} color="#8b5cf6" /></div>
                  <div className="muted" style={{ fontSize: 12 }}>{e.sets.map((s) => `${s.weightKg}×${s.reps}`).join(' · ')} · {fmtKcal(est.netKcal)}</div>
                </div>
                <div style={{ display: 'flex', gap: 2 }}>
                  <button onClick={() => setEdit({ type: 'strength', entry: e })} aria-label="编辑" style={iconBtn}><Pencil size={15} /></button>
                  <button onClick={() => delStrength(e.id)} aria-label="删除" style={iconBtn}><Trash2 size={15} /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {edit && (
        <Modal title="编辑记录" onClose={() => setEdit(null)}>
          {edit.type === 'cardio' ? (
            <CardioForm editEntry={edit.entry as CardioEntry} onClose={() => setEdit(null)} />
          ) : (
            <StrengthForm editEntry={edit.entry as StrengthEntry} onClose={() => setEdit(null)} />
          )}
        </Modal>
      )}
    </Card>
  );
}

const iconBtn: React.CSSProperties = { border: 'none', background: 'transparent', color: '#9aa4b2', padding: 4 };
