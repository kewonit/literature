'use client';

import type { ReactNode } from 'react';

export const ANY = 'Any';

export function Segmented<T extends string>({ value, options, onChange, label, wrap, disabled }: {
  value: T;
  options: readonly ({ value: T; label: string } | T)[];
  onChange: (value: T) => void;
  label: string;
  wrap?: boolean;
  disabled?: boolean;
}) {
  return (
    <div className={`seg${wrap ? ' seg-wrap' : ''}`} role="group" aria-label={label}>
      {options.map(option => {
        const { value: key, label: text } = typeof option === 'string' ? { value: option, label: option } : option;
        return (
          <button key={key} type="button" aria-pressed={value === key} disabled={disabled} onClick={() => onChange(key)}>
            {text}
          </button>
        );
      })}
    </div>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (checked: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" className="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}>
      <span />
    </button>
  );
}

export function Field({ label, value, children }: { label: string; value?: ReactNode; children: ReactNode }) {
  return (
    <div className="math-control field-row">
      <div className="range-line"><span>{label}{value !== undefined && <> <span className="math-value">{value}</span></>}</span></div>
      {children}
    </div>
  );
}
