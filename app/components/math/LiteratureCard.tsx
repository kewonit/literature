'use client';

import { useState } from 'react';

import Card from '@/app/components/Card';
import { chapterEnergy, ENERGY, literature, type ChapterSignal, type Terms } from '@/lib/math/coherence';
import { sampleSignals } from '@/lib/math/sketch';
import { Legend, Readout, Slider } from './ml';
import { EnergyBars, LiteratureEquation } from './plots';

// An eleven-chapter book with some drift, two broken facts and one late payoff.
const SAMPLE = sampleSignals(11);

export default function LiteratureCard({ signals, threads, weights = ENERGY, terms }: { signals?: ChapterSignal[]; threads?: number; weights?: typeof ENERGY; terms?: Terms }) {
  const [sigma, setSigma] = useState(ENERGY.sigma);
  const [lambda, setLambda] = useState(ENERGY.lambda);
  const [mu, setMu] = useState(ENERGY.mu);
  const [active, setActive] = useState<number | null>(null);
  const live = Boolean(signals);
  const data = signals ?? SAMPLE;
  const count = threads ?? 5;
  const shown = live ? weights : { sigma, lambda, mu };
  const score = literature(data, count, shown, terms);
  // Hovering a chapter shows its own share of the energy.
  const focus = active === null ? score : chapterEnergy(data[active], count, shown, terms);
  const notes = [
    active === null ? `E ${score.energy.toFixed(2)}` : `chapter ${active + 1}`,
    `arc ${focus.arc.toFixed(2)}`,
    `facts ${focus.continuity.toFixed(2)}`,
    `threads ${focus.threads.toFixed(2)}`,
  ];

  return (
    <Card title="Literature" description="Narrative energy scored as e to the minus E">
      <div className="experiment math-experiment">
        <Readout symbol="𝓛" value={score.index.toFixed(2)} notes={notes} />
        <LiteratureEquation />
        <EnergyBars signals={data} threads={count} weights={shown} terms={terms} labels={false} active={active} onHover={setActive} />
        <Legend items={[{ label: 'arc', tone: 'accent' }, { label: 'facts', tone: 'soft' }, { label: 'threads', tone: 'line' }]} />
        {!live && (
          <div className="slider-trio">
            <Slider label="Tolerance σ" value={sigma} min={0.05} max={0.4} step={0.01} onChange={setSigma} />
            <Slider label="Fact cost λ" value={lambda} min={0} max={8} step={0.1} onChange={setLambda} format={value => value.toFixed(1)} />
            <Slider label="Thread cost μ" value={mu} min={0} max={6} step={0.1} onChange={setMu} format={value => value.toFixed(1)} />
          </div>
        )}
      </div>
    </Card>
  );
}
