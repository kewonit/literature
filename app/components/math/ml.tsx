import { createElement as h, type ReactNode } from 'react';

export const mi = (value: string) => h('mi', null, value);
export const mo = (value: string) => h('mo', null, value);
export const mn = (value: string) => h('mn', null, value);
export const row = (...children: ReactNode[]) => h('mrow', null, ...children);
export const sub = (base: ReactNode, index: ReactNode) => h('msub', null, base, index);
export const sup = (base: ReactNode, exponent: ReactNode) => h('msup', null, base, exponent);
export const frac = (top: ReactNode, bottom: ReactNode) => h('mfrac', null, top, bottom);
export const hat = (base: ReactNode) => h('mover', { accent: 'true' }, base, mo('^'));
export const sum = (from: ReactNode, to: ReactNode) => h('munderover', null, mo('∑'), from, to);
export const sumUnder = (under: ReactNode) => h('munder', null, mo('∑'), under);
export const space = () => h('mspace', { width: '1em' });
export const paren = (...children: ReactNode[]) => row(mo('('), ...children, mo(')'));
export const bracket = (...children: ReactNode[]) => row(mo('['), ...children, mo(']'));
// Stacked equation lines, aligned on their first column.
export const lines = (...rows: ReactNode[]) => h('mtable', { columnalign: 'left', rowspacing: '0.5em' }, ...rows.map(r => h('mtr', null, h('mtd', null, r))));

export function Equation({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={`math-equations${wide ? ' math-equations-wide' : ''}`}>
      {h('math', { display: 'block', displaystyle: 'false', 'aria-label': label }, children)}
    </div>
  );
}

export function Slider({ label, value, min, max, step, onChange, format = (v: number) => v.toFixed(2) }: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
}) {
  return (
    <div className="math-control">
      <div className="range-line"><label>{label} <span className="math-value">{format(value)}</span></label></div>
      <input className="experiment-range" type="range" min={min} max={max} step={step} value={value} aria-label={label} onChange={event => onChange(Number(event.target.value))} />
    </div>
  );
}

// Shared plot frame: τ in [0, 1] → x in [8, 292], value in [0, 1] → y in [118, 8].
// Rounded so server and browser floating point agree during hydration.
export const fix = (value: number) => Math.round(value * 100) / 100;
export const px = (tau: number) => fix(8 + tau * 284);
export const py = (value: number) => fix(118 - value * 110);

// The live value a card is about, with its supporting numbers beside it.
export function Readout({ symbol, value, notes = [] }: { symbol: string; value: string; notes?: string[] }) {
  return (
    <div className="readout" aria-live="polite">
      <div className="readout-main"><span className="readout-symbol">{symbol}</span><span className="readout-value">{value}</span></div>
      {notes.length > 0 && <div className="readout-notes">{notes.map(note => <span key={note}>{note}</span>)}</div>}
    </div>
  );
}

export type Tone = 'accent' | 'soft' | 'line' | 'ink';

export function Legend({ items }: { items: { label: string; tone: Tone }[] }) {
  return (
    <div className="legend">
      {items.map(item => <span key={item.label}><i data-tone={item.tone} />{item.label}</span>)}
    </div>
  );
}
