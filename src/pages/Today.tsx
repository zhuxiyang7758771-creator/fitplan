import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '@/store/useStore';
import { useExerciseIndex } from '@/store/derived';
import {
  cardioNetKcal,
  strengthEstimate,
} from '@/lib/calc/stats';
import { calcVolume } from '@/lib/calc/strength';
import { findCardioExercise, findStrengthExercise } from '@/data/exercises';
import { Card, EstimateTag, Empty } from '@/components/ui';
import { Modal } from '@/components/Modal';
import { CardioForm, StrengthForm } from '@/components/WorkoutForm';
import { fmtKcal, fmtMinutes } from '@/lib/format';
import { todayKey } from '@/lib/calc/date';
import type { CardioEntry, StrengthEntry } from '@/types';
import { Plus, Trash2, Pencil, Flame, Dumbbell, Timer, Layers } from 'lucide-react';

export default function Today() {
  const data = useStore((s) => s.data);
  const delCardio = useStore((s) => s.deleteCardio);
  const delStrength = useStore((s) => s.deleteStrength);
  const idx = useExerciseIndex();
  const today = todayKey();
  const [edit, setEdit] = useState<{ type: 'cardio' | 'strength'; entry: CardioEntry | StrengthEntry } | null>(null);

  const dayCardio = data.cardio.filter((e) => e.date === today);
  const dayStrength = data.strength.filter((e) => e.date === today);

  const totals = useMemo(() => {
    const cardioKcal = dayCardio.reduce((s, e) => s + cardioNetKcal(e, idx), 0);
    const strengthKcal = dayStrength.reduce((s, e) => s + strengthEstimate(e, idx).netKcal, 0);
    const minutes =
      dayCardio.reduce((s, e) => s + e.durationMin, 0) +
      dayStrength.reduce((s, e) => s + strengthEstimate(e, idx).totalMin, 0);
    const volume = dayStrength.reduce((s, e) => s + calcVolume(e.sets), 0);
    return {
      kcal: cardioKcal + strengthKcal,
      minutes,
      volume: Math.round(volume),
      sessions: dayCardio.length + dayStrength.length,
    };
  }, [dayCardio, dayStrength, idx]);

  const hasData = dayCardio.length > 0 || dayStrength.length > 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Card>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Metric icon={<Flame size={15} color="#f97316" />} label="今日消耗" value={fmtKcal(totals.kcal)} />
          <Metric icon={<Timer size={15} color="#328ffb" />} label="运动时长" value={fmtMinutes(totals.minutes)} />
          <Metric icon={<Dumbbell size={15} color="#8b5cf6" />} label="训练次数" value={`${totals.sessions} 次`} />
          <Metric icon={<Layers size={15} color="#10b981" />} label="训练总量" value={`${totals.volume} kg`} />
        </div>
      </Card>

      {!hasData && (
        <Card>
          <Empty text="今天还没有训练记录" />
          <Link to="/add" className="btn" style={{ marginTop: 4 }}>
            <Plus size={18} /> 添加一次训练
          </Link>
        </Card>
      )}

      {dayCardio.map((e) => {
        const def = findCardioExercise(e.exerciseId, data.customExercises.filter((x) => x.type === 'cardio') as never);
        const kcal = cardioNetKcal(e, idx);
        return (
          <Card key={e.id}>
            <RowHead
              title={def?.name ?? '有氧'}
              tag="有氧"
              tagColor="#f97316"
              onEdit={() => setEdit({ type: 'cardio', entry: e })}
              onDelete={() => delCardio(e.id)}
            />
            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 6 }}>
              <Detail label="时长" value={`${e.durationMin} 分`} />
              {e.distanceKm != null && <Detail label="距离" value={`${e.distanceKm} km`} />}
              {e.speedKmh != null && <Detail label="速度" value={`${e.speedKmh} km/h`} />}
              {e.inclinePct != null && <Detail label="坡度" value={`${e.inclinePct}%`} />}
              <Detail label="消耗" value={fmtKcal(kcal)} color="#f97316" />
            </div>
            {e.note && <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>{e.note}</div>}
          </Card>
        );
      })}

      {dayStrength.map((e) => {
        const def = findStrengthExercise(e.exerciseId, data.customExercises.filter((x) => x.type === 'strength') as never);
        const est = strengthEstimate(e, idx);
        const vol = calcVolume(e.sets);
        return (
          <Card key={e.id}>
            <RowHead
              title={def?.name ?? '力量'}
              tag="力量"
              tagColor="#8b5cf6"
              onEdit={() => setEdit({ type: 'strength', entry: e })}
              onDelete={() => delStrength(e.id)}
            />
            <div style={{ marginTop: 6, fontSize: 14 }}>
              {e.sets.map((s) => `${s.weightKg}×${s.reps}`).join(' · ')}
            </div>
            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 6 }}>
              <Detail label="组数" value={`${e.sets.length} 组`} />
              <Detail label="时长" value={fmtMinutes(est.totalMin)} />
              <Detail label="训练量" value={`${Math.round(vol)} kg`} />
              <Detail label="消耗" value={fmtKcal(est.netKcal)} color="#8b5cf6" />
            </div>
            <div className="muted" style={{ fontSize: 11, marginTop: 4 }}>
              力量消耗为分段模型估算，与有氧 MET 口径不同 <EstimateTag text="估算" />
            </div>
            {e.note && <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>{e.note}</div>}
          </Card>
        );
      })}

      {edit && (
        <Modal title="编辑记录" onClose={() => setEdit(null)}>
          {edit.type === 'cardio' ? (
            <CardioForm editEntry={edit.entry as CardioEntry} onClose={() => setEdit(null)} />
          ) : (
            <StrengthForm editEntry={edit.entry as StrengthEntry} onClose={() => setEdit(null)} />
          )}
        </Modal>
      )}
    </div>
  );
}

function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }} className="label">
        {icon} {label}
      </div>
      <div style={{ fontWeight: 700, fontSize: 18, marginTop: 2 }}>{value}</div>
    </div>
  );
}

function RowHead({
  title,
  tag,
  tagColor,
  onEdit,
  onDelete,
}: {
  title: string;
  tag: string;
  tagColor: string;
  onEdit?: () => void;
  onDelete: () => void;
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span className="chip" style={{ background: tagColor + '22', color: tagColor }}>
          {tag}
        </span>
        <span style={{ fontWeight: 700, fontSize: 15 }}>{title}</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        {onEdit && (
          <button onClick={onEdit} aria-label="编辑" style={iconBtn}>
            <Pencil size={16} />
          </button>
        )}
        <button onClick={onDelete} aria-label="删除" style={iconBtn}>
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  );
}

function Detail({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div>
      <div className="label" style={{ fontSize: 11 }}>{label}</div>
      <div style={{ fontWeight: 600, fontSize: 14, color: color ?? '#1a1d23' }}>{value}</div>
    </div>
  );
}

const iconBtn: React.CSSProperties = {
  border: 'none',
  background: 'transparent',
  color: '#9aa4b2',
  padding: 4,
};
