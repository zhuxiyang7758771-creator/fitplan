import type { ReactNode } from 'react';
import { X } from 'lucide-react';

/** 移动端底部弹窗（加在固定遮罩上） */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(16,24,40,0.45)',
        zIndex: 100,
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: '#fff',
          width: '100%',
          maxWidth: 480,
          maxHeight: '92%',
          overflowY: 'auto',
          borderTopLeftRadius: 18,
          borderTopRightRadius: 18,
          padding: 16,
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <b style={{ fontSize: 16 }}>{title}</b>
          <button onClick={onClose} aria-label="关闭" style={iconBtn}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

const iconBtn: React.CSSProperties = { border: 'none', background: 'transparent', color: '#5b6472', padding: 4 };
