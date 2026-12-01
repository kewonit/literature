'use client';

import { useState, type ReactNode } from 'react';

import { Slider } from '@/app/components/math/ml';
import { EnergyBars, EscalationEquation, EscalationPlot, LiteratureEquation, PressureEquation, ThreadLanes } from '@/app/components/math/plots';
import { scoring } from '@/lib/book/metrics';
import { escalationOf, LIMITS, STRICT, STRICTNESS, threadCount, type Control, type Formulas } from '@/lib/book/settings';
import { climaxChapter } from '@/lib/math/escalation';
import { sampleSignals, sketchThreads } from '@/lib/math/sketch';
import { Field, Segmented, Switch } from '@/app/components/controls';

type Key = keyof Formulas;

const KEYS: Key[] = ['literature', 'escalation', 'threads'];
const NAMES: Record<Key, string> = { literature: 'Literature', escalation: 'Escalation', threads: 'Threads' };
const WAVES = ['1', '2', '3', '4', '5'] as const;
const DRAFTS = ['1', '2', '3', '4'] as const;

// Each formula is a tile drawn for this book's length; its switch decides whether
// generation uses it, and the open tile's panel tunes it.
export default function FormulaControls({ value, onChange, control, onControl, chapters }: { value: Formulas; onChange: (value: Formulas) => void; control: Control; onControl: (control: Control) => void; chapters: number }) {
  const [open, setOpen] = useState<Key | null>(null);
  const [scrub, setScrub] = useState<number | null>(null);
  const set = <K extends Key>(key: K, patch: Partial<Formulas[K]>) => onChange({ ...value, [key]: { ...value[key], ...patch } });

  const params = escalationOf(value);
  const climax = climaxChapter(chapters, params);
  const count = value.threads.count ?? threadCount(chapters);
  const threads = sketchThreads(chapters, count, climax);
  const { weights, terms } = scoring(value);
  const signals = sampleSignals(chapters, { params, rounds: STRICT[value.literature.strictness].rounds, threads: value.threads.on });
  const k = Math.min(scrub ?? Math.round(chapters * 0.6), chapters);

  const plot = (key: Key, live: boolean) => {
    if (key === 'literature') return <EnergyBars signals={signals} threads={value.threads.on ? count : 0} weights={weights} terms={terms} />;
    if (key === 'escalation') return <EscalationPlot params={params} chapters={chapters} limits={LIMITS.climax} onClimax={live ? climax => set('escalation', { climax }) : undefined} />;
    return <ThreadLanes threads={threads} chapters={chapters} k={k} onScrub={live ? setScrub : undefined} />;
  };

  const panels: Record<Key, { equation: ReactNode; controls: ReactNode }> = {
    literature: {
      equation: <LiteratureEquation />,
      controls: (
        <div className="slider-pair">
          <Field label="Strictness">
            <Segmented label="Strictness" value={value.literature.strictness} options={STRICTNESS} onChange={strictness => set('literature', { strictness })} disabled={!value.literature.on} />
          </Field>
          <Field label="Drafts">
            <Segmented label="Drafts" value={String(control.drafts) as (typeof DRAFTS)[number]} options={DRAFTS} onChange={drafts => onControl({ ...control, drafts: Number(drafts) })} disabled={!value.literature.on} />
          </Field>
        </div>
      ),
    },
    escalation: {
      equation: <EscalationEquation />,
      controls: (
        <div className="slider-trio">
          <Slider label="Climax φ" value={value.escalation.climax} min={LIMITS.climax[0]} max={LIMITS.climax[1]} step={0.01} onChange={climax => set('escalation', { climax })} />
          <Field label="Waves m">
            <Segmented label="Waves" value={String(value.escalation.waves) as (typeof WAVES)[number]} options={WAVES} onChange={waves => set('escalation', { waves: Number(waves) })} disabled={!value.escalation.on} />
          </Field>
          <Field label="Feedback">
            <Segmented label="Feedback" value={control.feedback ? 'On' : 'Off'} options={['On', 'Off'] as const} onChange={feedback => onControl({ ...control, feedback: feedback === 'On' })} disabled={!value.escalation.on} />
          </Field>
        </div>
      ),
    },
    threads: {
      equation: <PressureEquation />,
      controls: <Slider label="Threads" value={count} min={LIMITS.threads[0]} max={LIMITS.threads[1]} step={1} onChange={count => set('threads', { count })} format={value => String(value)} />,
    },
  };

  return (
    <div className="formulas">
      <div className="formula-tiles">
        {KEYS.map(key => (
          <div key={key} className="formula-tile" data-on={value[key].on}>
            <button type="button" className="formula-face" aria-expanded={open === key} aria-controls="formula-panel" onClick={() => setOpen(open === key ? null : key)}>
              <span className="plot" aria-hidden="true">{plot(key, false)}</span>
              <span className="formula-name">{NAMES[key]}</span>
            </button>
            <Switch label={NAMES[key]} checked={value[key].on} onChange={on => set(key, { on })} />
          </div>
        ))}
      </div>
      {open && (
        <div id="formula-panel" className="formula-panel experiment math-experiment" data-on={value[open].on} inert={!value[open].on}>
          {panels[open].equation}
          {plot(open, value[open].on)}
          {panels[open].controls}
        </div>
      )}
    </div>
  );
}
