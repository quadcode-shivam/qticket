'use client';
/** Small interaction pieces shared by every screen. */
import { MoreHorizontal } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { HoldActionButton } from '@/vendor/beui/components/motion/hold-action-button';
import { Switch as Toggle } from '@/vendor/beui/components/motion/switch';

/** Destructive actions: the button must be held for a moment. Letting go early does nothing. */
export function HoldButton({ onConfirm, children, disabled, ms = 1100 }: { onConfirm: () => unknown; children: React.ReactNode; disabled?: boolean; ms?: number }) {
  const [round, setRound] = useState(0); // a new round resets the filled button after the work is done
  return (
    <HoldActionButton key={round} type="horizontal" holdDuration={ms} disabled={disabled} className="holdbtn h-12 min-w-0 w-full" fillClassName="bg-[#ff5470]"
      holdingLabel="Keep holding…" completeLabel="Working…" onHoldComplete={async () => { try { await onConfirm(); } finally { setRound((n) => n + 1); } }}>
      {children}
    </HoldActionButton>
  );
}

/** Choice chips with a highlight that glides to the chosen one. */
export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; label: string }) {
  const at = Math.max(0, options.findIndex(([v]) => v === value));
  return (
    <div className="segmented" role="radiogroup" aria-label={label} style={{ '--n': options.length, '--at': at } as React.CSSProperties}>
      <i aria-hidden="true" />
      {options.map(([v, text]) => <button key={v} type="button" role="radio" aria-checked={v === value} onClick={() => onChange(v)}>{text}</button>)}
    </div>
  );
}

/** On/off switch. */
export const Switch = ({ on, onChange, children }: { on: boolean; onChange: (on: boolean) => void; children: string }) => (
  <Toggle checked={on} onCheckedChange={onChange} label={children} ariaLabel={children} />
);

export type Action = { label: string; icon?: React.ReactNode; onClick: () => unknown; danger?: boolean };

/** "More" button whose menu grows out of the button that opened it. */
export function Menu({ actions, label = 'Actions' }: { actions: Action[]; label?: string }) {
  const button = useRef<HTMLButtonElement>(null);
  const [at, setAt] = useState<React.CSSProperties>();
  useEffect(() => {
    if (!at) return;
    const close = () => setAt(undefined);
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { close(); button.current?.focus(); } };
    addEventListener('scroll', close, true); addEventListener('resize', close); addEventListener('keydown', key);
    return () => { removeEventListener('scroll', close, true); removeEventListener('resize', close); removeEventListener('keydown', key); };
  }, [at]);
  function open() {
    const box = button.current!.getBoundingClientRect();
    const up = box.bottom + actions.length * 44 + 24 > innerHeight;
    setAt({ right: Math.max(8, innerWidth - box.right), ...(up ? { bottom: innerHeight - box.top + 6 } : { top: box.bottom + 6 }), transformOrigin: up ? 'bottom right' : 'top right' });
  }
  return (
    <>
      <button ref={button} type="button" className="btn s dots" aria-label={label} aria-haspopup="menu" aria-expanded={!!at} onClick={open}><MoreHorizontal size={18} aria-hidden /></button>
      {at && createPortal(<>
        <div className="menu-back" onClick={() => setAt(undefined)} />
        <div className="menu" role="menu" style={at}>
          {actions.map((a) => <button key={a.label} type="button" role="menuitem" className={a.danger ? 'danger' : ''} onClick={() => { setAt(undefined); a.onClick(); }}>{a.icon}{a.label}</button>)}
        </div>
      </>, document.body)}
    </>
  );
}

/** One button from start to finish: fills up while working, then shows that it is done. */
export function ProgressButton({ run, idle, done, disabled }: { run: () => unknown; idle: React.ReactNode; done: React.ReactNode; disabled?: boolean }) {
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  async function start() {
    setState('busy');
    try {
      await Promise.all([run(), new Promise((r) => setTimeout(r, 600))]); // long enough to be seen
      setState('done');
      setTimeout(() => setState('idle'), 1800);
    } catch (e) { setState('idle'); throw e; }
  }
  return (
    <button type="button" className={`btn s progress ${state}`} disabled={disabled || state !== 'idle'} onClick={start} aria-live="polite">
      <span>{state === 'done' ? done : idle}</span>
    </button>
  );
}

/** The element leans a few pixels towards the pointer. Mouse only. */
export function magnet(e: React.PointerEvent<HTMLElement>) {
  if (e.pointerType !== 'mouse') return;
  const box = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.translate = `${(e.clientX - box.x - box.width / 2) * 0.18}px ${(e.clientY - box.y - box.height / 2) * 0.3}px`;
}
export const release = (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.translate = ''; };
