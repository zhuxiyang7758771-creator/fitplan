import { useRef, useState } from 'react';
import { useStore } from '@/store/useStore';
import { useExerciseIndex } from '@/store/derived';
import { goalProgress } from '@/lib/calc/stats';
import { STRENGTH_EXERCISES } from '@/data/exercises';
import { exportJson, exportCsv, parseImport } from '@/lib/storage/transfer';
import { Card, Field, SectionTitle, ProgressBar, EstimateTag } from '@/components/ui';
import { fmtNum } from '@/lib/format';
import { Download, Upload, Trash2 } from 'lucide-react';

export default function Settings() {
  const data = useStore((s) => s.data);
  const updateGoals = useStore((s) => s.updateGoals);
  const updateSettings = useStore((s) => s.updateSettings);
  const replaceData = useStore((s) => s.replaceData);
  const resetData = useStore((s) => s.resetData);
  const idx = useExerciseIndex();

  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const goals = data.goals;
  const progress = goalProgress(data, idx);

  const onImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = parseImport(text);
    if (res.ok && res.data) {
      replaceData(res.data);
      setMsg({ ok: true, text: res.message + (res.warnings?.length ? '；' + res.warnings.join('；') : '') });
    } else {
      setMsg({ ok: false, text: res.message });
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const onReset = () => {
    if (window.confirm('确定要清空所有本地数据吗？此操作不可恢复，建议先导出备份。')) {
      resetData();
      setMsg({ ok: true, text: '已清空全部数据' });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Card title="目标">
        <SectionTitle>每周目标</SectionTitle>
        <Field label="每周运动次数（次）">
          <input className="input" type="number" value={goals.weeklySessions} onChange={(e) => updateGoals({ weeklySessions: Math.round(Number(e.target.value) || 0) })} />
        </Field>
        <Field label="每周运动时长（分钟）">
          <input className="input" type="number" value={goals.weeklyMinutes} onChange={(e) => updateGoals({ weeklyMinutes: Math.round(Number(e.target.value) || 0) })} />
        </Field>
        <Field label="每周运动消耗（kcal）">
          <input className="input" type="number" value={goals.weeklyCalories} onChange={(e) => updateGoals({ weeklyCalories: Math.round(Number(e.target.value) || 0) })} />
        </Field>

        <SectionTitle>力量动作目标重量</SectionTitle>
        <div style={{ display: 'flex', gap: 8 }}>
          <select
            className="select"
            style={{ flex: 2 }}
            value={goals.strengthTarget?.exerciseId ?? ''}
            onChange={(e) =>
              updateGoals(
                e.target.value
                  ? { strengthTarget: { exerciseId: e.target.value, targetWeightKg: goals.strengthTarget?.targetWeightKg ?? 60 } }
                  : { strengthTarget: undefined },
              )
            }
          >
            <option value="">未设置</option>
            {STRENGTH_EXERCISES.map((ex) => (
              <option key={ex.id} value={ex.id}>{ex.name}</option>
            ))}
          </select>
          <input
            className="input"
            style={{ flex: 1 }}
            type="number"
            placeholder="kg"
            disabled={!goals.strengthTarget}
            value={goals.strengthTarget?.targetWeightKg ?? ''}
            onChange={(e) => goals.strengthTarget && updateGoals({ strengthTarget: { ...goals.strengthTarget, targetWeightKg: Number(e.target.value) || 0 } })}
          />
        </div>

        <div style={{ marginTop: 14 }}>
          {progress.map((g) => (
            <div key={g.key} style={{ marginBottom: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
                <span>{g.label}</span>
                <span className="muted">
                  {g.mode === 'delta'
                    ? `当前 ${fmtNum(g.current, 1)} / 目标 ${fmtNum(g.target, 1)} kg`
                    : `${fmtNum(g.current)} / ${fmtNum(g.target)} ${g.unit}`}
                </span>
              </div>
              <ProgressBar percent={g.percent} color={g.key === 'weight' ? '#328ffb' : '#10b981'} />
            </div>
          ))}
        </div>
      </Card>

      <Card title="偏好">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <span style={{ fontSize: 14 }}>显示食物热效应（TEF）</span>
          <button className={data.settings.showTef ? 'chip chip-active' : 'chip'} onClick={() => updateSettings({ showTef: !data.settings.showTef })} style={{ border: 'none' }}>
            {data.settings.showTef ? '开' : '关'}
          </button>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 14 }}>一周起始日</span>
          <div className="seg" style={{ width: 160 }}>
            <button className={data.settings.weekStartsOn === 1 ? 'active' : ''} onClick={() => updateSettings({ weekStartsOn: 1 })}>周一</button>
            <button className={data.settings.weekStartsOn === 0 ? 'active' : ''} onClick={() => updateSettings({ weekStartsOn: 0 })}>周日</button>
          </div>
        </div>
      </Card>

      <Card title="数据管理">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <button className="btn btn-ghost" onClick={() => exportJson(data)}><Download size={16} /> 导出 JSON</button>
          <button className="btn btn-ghost" onClick={() => fileRef.current?.click()}><Upload size={16} /> 导入 JSON</button>
          <button className="btn btn-ghost" onClick={() => exportCsv(data, 'cardio')}>CSV 有氧</button>
          <button className="btn btn-ghost" onClick={() => exportCsv(data, 'strength')}>CSV 力量</button>
          <button className="btn btn-ghost" onClick={() => exportCsv(data, 'weights')}>CSV 体重</button>
          <button className="btn btn-danger" onClick={onReset}><Trash2 size={16} /> 清空数据</button>
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" style={{ display: 'none' }} onChange={onImport} />
        {msg && (
          <div className="card" style={{ marginTop: 12, background: msg.ok ? '#e8f8f0' : '#fee2e2', boxShadow: 'none', fontSize: 13, color: msg.ok ? '#047857' : '#dc2626' }}>
            {msg.text}
          </div>
        )}
        <div className="muted" style={{ fontSize: 11, marginTop: 10 }}>
          数据保存在本机浏览器（localStorage），刷新或重开不会丢失；升级时请先导出 JSON 备份。
        </div>
      </Card>

      <Card title="计算说明">
        <div style={{ fontSize: 13, lineHeight: 1.7, color: '#5b6472' }}>
          <p><b>基础代谢 BMR</b>（默认 Mifflin-St Jeor）：<br />
          男 = 10×体重 + 6.25×身高 − 5×年龄 + 5；女 = 10×体重 + 6.25×身高 − 5×年龄 − 161。<br />
          另支持 Katch-McArdle（需体脂率）与 Harris-Benedict。结果均为<b>估算</b>。</p>

          <p style={{ marginTop: 8 }}><b>有氧运动消耗</b>（MET 法）：<br />
          净消耗 = (MET − 1) × 体重 × 时长(小时)。减 1 是为了扣除这段时间本就会发生的基础代谢，避免与 BMR 重复计算。跑步/步行/爬坡采用 ACSM 代谢公式（速度 + 坡度），骑行按速度分档查 Compendium 表，其余取固定 MET。</p>

          <p style={{ marginTop: 8 }}><b>力量训练消耗</b>（分段间歇模型）：<br />
          做功段按每组次数推导时长、休息段按组间休息计，分别套用不同 MET（含 EPOC 缺失，故通常低于有氧）。训练量 = Σ(重量 × 次数)。与有氧 MET 口径不同，均标记<b>估算</b>。</p>

          <p style={{ marginTop: 8 }}><b>总消耗口径</b>：<br />
          今日总消耗 = BMR + 运动净消耗 + TEF（食物热效应，约 10%）。<br />
          <b>TDEE</b> 是「BMR × 活动系数」得到的全天总消耗参考值，已内含活动与运动，<b>不可</b>再与运动消耗相加，否则会重复计算。</p>

          <p style={{ marginTop: 8 }} className="muted">
            数据来源：Ainsworth BE et al. Compendium of Physical Activities (2011)；ACSM 代谢公式；Mifflin-St Jeor (1990) 等。所有热量均非医学精确值。
          </p>
          <div style={{ marginTop: 6 }}><EstimateTag text="所有热量均为估算" /></div>
        </div>
      </Card>
    </div>
  );
}
