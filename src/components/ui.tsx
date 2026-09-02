import type { ReactNode } from 'react';
import { Info } from 'lucide-react';

export function Card({
  title,
  right,
  children,
  className,
}: {
  title?: ReactNode;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`card${className ? ' ' + className : ''}`}>
      {(title || right) && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 12,
          }}
        >
          {title && <div style={{ fontWeight: 700, fontSize: 15 }}>{title}</div>}
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({
  label,
  value,
  unit,
  sub,
  color = '#1a1d23',
}: {
  label: ReactNode;
  value: ReactNode;
  unit?: string;
  sub?: ReactNode;
  color?: string;
}) {
  return (
    <div>
      <div className="label">{label}</div>
      <div className="value-lg" style={{ color }}>
        {value}
        {unit && <span style={{ fontSize: 13, fontWeight: 600, marginLeft: 3 }}>{unit}</span>}
      </div>
      {sub && <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

export function EstimateTag({ text = '估算' }: { text?: string }) {
  return (
    <span className="estimate-tag">
      <Info size={11} />
      {text}
    </span>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <div style={{ fontWeight: 700, fontSize: 16, margin: '4px 0 12px' }}>{children}</div>
  );
}

export function ProgressBar({
  percent,
  color = '#328ffb',
  height = 8,
}: {
  percent: number;
  color?: string;
  height?: number;
}) {
  const p = Math.max(0, Math.min(100, percent));
  return (
    <div
      style={{
        width: '100%',
        height,
        background: '#eef1f6',
        borderRadius: 999,
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          width: `${p}%`,
          height: '100%',
          background: color,
          borderRadius: 999,
          transition: 'width 0.3s',
        }}
      />
    </div>
  );
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: Array<{ label: string; value: T }>;
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button
          key={String(o.value)}
          className={o.value === value ? 'active' : ''}
          onClick={() => onChange(o.value)}
          type="button"
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Empty({ text }: { text: string }) {
  return (
    <div
      className="muted"
      style={{ textAlign: 'center', padding: '28px 12px', fontSize: 14 }}
    >
      {text}
    </div>
  );
}

export function Field({
  label,
  children,
  hint,
}: {
  label: ReactNode;
  children: ReactNode;
  hint?: ReactNode;
}) {
  return (
    <div className="field">
      <label>{label}</label>
      {children}
      {hint && <div className="muted" style={{ fontSize: 11 }}>{hint}</div>}
    </div>
  );
}
