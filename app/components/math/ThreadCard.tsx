'use client';

import { useState } from 'react';

import Card from '@/app/components/Card';
import type { Thread } from '@/lib/book/schema';
import { PRESSURE, threadPressure } from '@/lib/math/coherence';
import { Legend, Readout, Slider } from './ml';
import { PressureEquation, ThreadLanes } from './plots';

const SAMPLE: Thread[] = [
  { key: 'letter', label: '', opens: 1, closes: 21 },
  { key: 'oath', label: '', opens: 2, closes: 24 },
  { key: 'debt', label: '', opens: 3, closes: 12 },
  { key: 'brother', label: '', opens: 5, closes: 17 },
  { key: 'map', label: '', opens: 8, closes: 15 },
];

export default function ThreadCard({ threads, chapters, current, closed }: {
  threads?: Thread[];
  chapters?: number;
  current?: number;
  closed?: string[];
}) {
  const list = (threads?.length ? threads : SAMPLE).slice(0, 8);
  const n = chapters ?? 24;
  const [picked, setK] = useState(Math.round(n * 0.55));
  const [gamma, setGamma] = useState(PRESSURE.gamma);
  const live = Boolean(current);
  const k = current ?? picked;
  const done = new Set(closed);
  const open = list.filter(thread => !done.has(thread.key) && k >= thread.opens);
  const pressures = open.map(thread => threadPressure(thread, k, gamma));
  const mean = pressures.length ? pressures.reduce((sum, value) => sum + value, 0) / pressures.length : 0;
  const near = pressures.filter(value => value >= PRESSURE.threshold).length;

  return (
    <Card title="Threads" description="Chekhov pressure toward each payoff">
      <div className="experiment math-experiment">
        <Readout symbol="P̄" value={mean.toFixed(2)} notes={[`chapter ${k} of ${n}`, `${near} near payoff`, live ? `${done.size} of ${list.length} paid off` : `${open.length} open`]} />
        <PressureEquation />
        <ThreadLanes threads={list} chapters={n} k={k} closed={closed} gamma={gamma} onScrub={live ? undefined : setK} />
        <Legend items={[{ label: 'pressure', tone: 'accent' }, { label: 'span', tone: 'line' }, ...(live ? [{ label: 'paid off', tone: 'ink' as const }] : [])]} />
        {!live && (
          <div className="slider-pair">
            <Slider label="Chapter k" value={k} min={1} max={n} step={1} onChange={setK} format={value => String(value)} />
            <Slider label="Exponent γ" value={gamma} min={0.5} max={4} step={0.1} onChange={setGamma} format={value => value.toFixed(1)} />
          </div>
        )}
      </div>
    </Card>
  );
}
