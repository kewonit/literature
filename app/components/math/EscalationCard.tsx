'use client';

import { useState } from 'react';

import Card from '@/app/components/Card';
import { Field, Segmented } from '@/app/components/controls';
import { climaxChapter, ESCALATION, type Escalation } from '@/lib/math/escalation';
import { Legend, Readout, Slider } from './ml';
import { EscalationEquation, EscalationPlot } from './plots';

type Measured = { target: number; tension: number };

const WAVES = ['1', '2', '3', '4', '5'] as const;

export default function EscalationCard({ chapters, measured, params = ESCALATION }: { chapters?: number; measured?: Measured[]; params?: Escalation }) {
  const [climax, setClimax] = useState(params.climax);
  const [release, setRelease] = useState(params.release);
  const [waves, setWaves] = useState(params.beats);
  const live = Boolean(measured);
  const shown = live ? params : { ...params, climax, release, beats: waves };
  const n = chapters ?? 11;
  const peak = climaxChapter(n, shown);
  const drift = measured?.length ? measured.reduce((sum, m) => sum + Math.abs(m.tension - m.target), 0) / measured.length : null;

  return (
    <Card title="Escalation" description="Tension climbs in waves, peaks late, then falls">
      <div className="experiment math-experiment">
        {live ? (
          <Readout symbol="Δ" value={drift === null ? '-' : drift.toFixed(2)} notes={['mean drift', `${measured!.length} of ${n} chapters`, `climax ${peak}`]} />
        ) : (
          <Readout symbol="φ" value={climax.toFixed(2)} notes={[`climax at chapter ${peak} of ${n}`, `${waves} waves`, `release ${release.toFixed(2)}`]} />
        )}
        <EscalationEquation />
        <EscalationPlot params={shown} chapters={n} measured={measured} axes onClimax={live ? undefined : setClimax} />
        <Legend items={live ? [{ label: 'target', tone: 'accent' }, { label: 'measured', tone: 'ink' }] : [{ label: 'target per chapter', tone: 'accent' }]} />
        {!live && (
          <div className="slider-pair">
            <Slider label="Release r" value={release} min={0} max={1} step={0.01} onChange={setRelease} />
            <Field label="Waves m">
              <Segmented label="Waves" value={String(waves) as (typeof WAVES)[number]} options={WAVES} onChange={value => setWaves(Number(value))} />
            </Field>
          </div>
        )}
      </div>
    </Card>
  );
}
