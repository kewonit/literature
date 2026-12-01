'use client';

import { useState } from 'react';

import Card from '@/app/components/Card';
import { MEMORY } from '@/lib/math/coherence';
import { Equation, Legend, mi, mo, paren, Readout, row, Slider, sub, sup } from './ml';
import { MemoryBars, memoryParts } from './plots';

const K = 20;
// Entity overlap J(E_k, E_j) for a sample chapter 20 against chapters 1 to 19.
const OVERLAP = [0.1, 0.6, 0, 0.2, 0.8, 0.1, 0, 0.3, 0.5, 0.1, 0, 0.7, 0.2, 0.1, 0.4, 0, 0.3, 0.2, 0.5];

function WeightEquation() {
  return (
    <Equation wide label="w of k and j equals e to the minus lambda times k minus j, plus mu times J of E sub k and E sub j">
      {row(mi('w'), paren(mi('k'), mo(','), mi('j')), mo('='), sup(mi('e'), row(mo('−'), mi('λ'), paren(mi('k'), mo('−'), mi('j')))), mo('+'), mi('μ'), mi('J'), paren(sub(mi('E'), mi('k')), mo(','), sub(mi('E'), mi('j'))))}
    </Equation>
  );
}

export default function MemoryCard() {
  const [lambda, setLambda] = useState(MEMORY.lambda);
  const [mu, setMu] = useState(MEMORY.mu);
  const [keep, setKeep] = useState(MEMORY.keep);
  const [active, setActive] = useState<number | null>(null);
  const parts = memoryParts(K, OVERLAP, lambda, mu);
  // Without a hover, the readout explains the heaviest chapter.
  const focus = active ?? parts.reduce((best, part, i) => (part.total > parts[best].total ? i : best), 0);

  return (
    <Card title="Memory" description="Relevance-decayed recall under a token budget">
      <div className="experiment math-experiment">
        <Readout symbol="w" value={parts[focus].total.toFixed(2)} notes={[`chapter ${focus + 1} for chapter ${K}`, `recency ${parts[focus].recency.toFixed(2)}`, `overlap ${parts[focus].overlap.toFixed(2)}`]} />
        <WeightEquation />
        <MemoryBars k={K} overlaps={OVERLAP} lambda={lambda} mu={mu} keep={keep} active={active} onHover={setActive} />
        <Legend items={[{ label: 'recency', tone: 'accent' }, { label: 'overlap', tone: 'soft' }, { label: 'left out', tone: 'line' }]} />
        <div className="slider-trio">
          <Slider label="Decay λ" value={lambda} min={0} max={1} step={0.01} onChange={setLambda} />
          <Slider label="Overlap μ" value={mu} min={0} max={2} step={0.05} onChange={setMu} />
          <Slider label="Keep" value={keep} min={1} max={12} step={1} onChange={setKeep} format={value => String(value)} />
        </div>
      </div>
    </Card>
  );
}
