import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { X, ChevronLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export function PageHeader({ title, subtitle, back, right }: { title: string; subtitle?: string; back?: boolean; right?: ReactNode }) {
  const nav = useNavigate();
  return (
    <header className="safe-top sticky top-0 z-20 -mx-4 mb-3 px-4 pb-2 pt-3 backdrop-blur-xl" style={{ background: 'color-mix(in srgb, var(--bg) 85%, transparent)' }}>
      <div className="flex items-center gap-2">
        {back && (
          <button aria-label="Voltar" onClick={() => nav(-1)} className="-ml-2 rounded-full p-2 active:opacity-60"><ChevronLeft size={24} /></button>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-bold tracking-tight">{title}</h1>
          {subtitle && <p className="muted truncate text-sm">{subtitle}</p>}
        </div>
        {right}
      </div>
    </header>
  );
}

export function Ring({ value, max, size = 120, stroke = 10, children }: { value: number; max: number; size?: number; stroke?: number; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = max > 0 ? Math.min(1, value / max) : 0;
  const over = max > 0 && value > max;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={over ? '#f59e0b' : 'var(--accent)'} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct)} style={{ transition: 'stroke-dashoffset .8s cubic-bezier(.2,.8,.2,1)' }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

export function Bar({ value, max, label, unit = '', color }: { value: number; max: number; label?: string; unit?: string; color?: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div>
      {label && (
        <div className="mb-1 flex justify-between text-xs">
          <span className="muted font-medium">{label}</span>
          <span className="font-semibold tabular-nums">{Math.round(value)}<span className="muted">/{Math.round(max)}{unit}</span></span>
        </div>
      )}
      <div className="track h-2"><div className="fill" style={{ width: `${pct}%`, background: color }} /></div>
    </div>
  );
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <div className="backdrop absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="sheet safe-bottom relative max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-t-3xl p-4 sm:rounded-3xl" style={{ background: 'var(--surface)' }}>
        <div className="mx-auto mb-3 h-1 w-10 rounded-full sm:hidden" style={{ background: 'var(--border)' }} />
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button aria-label="Fechar" onClick={onClose} className="rounded-full p-2" style={{ background: 'var(--surface-2)' }}><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Chips<T extends string | number>({ options, value, onChange, multi = true }: {
  options: { value: T; label: string }[]; value: T[]; onChange: (v: T[]) => void; multi?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = value.includes(o.value);
        return (
          <button type="button" key={String(o.value)} className="chip" data-on={on}
            onClick={() => onChange(multi ? (on ? value.filter((v) => v !== o.value) : [...value, o.value]) : [o.value])}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Seg<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="tablist">
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={value === o.value} data-on={value === o.value} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

export function Empty({ icon, title, text, action }: { icon: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-2 py-8 text-center">
      <div className="accent">{icon}</div>
      <p className="font-semibold">{title}</p>
      {text && <p className="muted max-w-xs text-sm">{text}</p>}
      {action}
    </div>
  );
}

// ───── Toast
type ToastMsg = { id: number; title: string; body?: string };
const ToastCtx = createContext<(title: string, body?: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastMsg[]>([]);
  const push = useCallback((title: string, body?: string) => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, title, body }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 4000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="safe-top pointer-events-none fixed inset-x-0 top-2 z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className="anim-in pointer-events-auto w-full max-w-md rounded-2xl border px-4 py-3 shadow-xl" style={{ background: 'var(--surface)', borderColor: 'var(--accent)' }}>
            <p className="text-sm font-semibold">{t.title}</p>
            {t.body && <p className="muted text-xs">{t.body}</p>}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function NumberField({ label, value, onChange, step = 1, min, max, suffix }: {
  label: string; value: number | ''; onChange: (v: number | '') => void; step?: number; min?: number; max?: number; suffix?: string;
}) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <div className="relative">
        <input className="input pr-12" type="number" inputMode="decimal" step={step} min={min} max={max} value={value}
          onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} />
        {suffix && <span className="muted pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm">{suffix}</span>}
      </div>
    </label>
  );
}
