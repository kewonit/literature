'use client';

import type { KeyboardEvent, PointerEvent } from 'react';

import type { Thread } from '@/lib/book/schema';
import { chapterEnergy, ENERGY, literature, memoryWeight, PRESSURE, threadPressure, type ChapterSignal, type Terms } from '@/lib/math/coherence';
import { chapterTargets, climaxChapter, ESCALATION, escalation, type Escalation } from '@/lib/math/escalation';
import { bracket, Equation, fix, frac, hat, lines, mi, mn, mo, paren, px, py, row, space, sub, sumUnder, sup } from './ml';

// The three formulas drawn once, for /method, the book shelf and the /new panels.
// Every plot shares the 300 × 126 frame of ml.tsx.

export function EscalationEquation() {
  return (
    <Equation wide label="T of tau equals h plus one minus h, times u to the a, times one minus r times one minus u times sine squared of pi m u, where u is tau over phi">
      {lines(
        row(mi('T'), mo('='), mi('h'), mo('+'), paren(mn('1'), mo('−'), mi('h')), sup(mi('u'), mi('a')), bracket(mn('1'), mo('−'), mi('r'), paren(mn('1'), mo('−'), mi('u')), sup(mi('sin'), mn('2')), mi('π'), mi('m'), mi('u'))),
        row(mi('u'), mo('='), mi('τ'), mo('/'), mi('φ'), space(), mi('τ'), mo('≤'), mi('φ')),
      )}
    </Equation>
  );
}

export function PressureEquation() {
  return (
    <Equation label="P sub i of k equals the quantity k minus s sub i over d sub i minus s sub i, to the power gamma">
      {row(sub(mi('P'), mi('i')), paren(mi('k')), mo('='), sup(paren(frac(row(mi('k'), mo('−'), sub(mi('s'), mi('i'))), row(sub(mi('d'), mi('i')), mo('−'), sub(mi('s'), mi('i'))))), mi('γ')))}
    </Equation>
  );
}

export function LiteratureEquation() {
  return (
    <Equation wide label="Literature score L equals e to the minus E, where E is the mean over chapters of squared tension drift over two sigma squared, plus lambda times contradictions over claims, plus mu times overdue threads over all threads">
      {lines(
        row(mi('𝓛'), mo('='), sup(mi('e'), row(mo('−'), mi('E')))),
        row(mi('E'), mo('='), frac(mn('1'), mi('N')), sumUnder(mi('k')), bracket(
          frac(sup(paren(sub(hat(mi('t')), mi('k')), mo('−'), sub(mi('T'), mi('k'))), mn('2')), row(mn('2'), sup(mi('σ'), mn('2')))),
          mo('+'), mi('λ'), frac(sub(mi('χ'), mi('k')), sub(mi('c'), mi('k'))),
          mo('+'), mi('μ'), frac(sub(mi('D'), mi('k')), row(mo('|'), mi('Θ'), mo('|'))),
        )),
      )}
    </Equation>
  );
}

// τ under the pointer, from the plot's on-screen box.
function tauAt(svg: SVGSVGElement, clientX: number) {
  const box = svg.getBoundingClientRect();
  return Math.min(1, Math.max(0, ((clientX - box.left) / box.width * 300 - 8) / 284));
}

const STEPS: Record<string, number> = { ArrowLeft: -0.01, ArrowDown: -0.01, ArrowRight: 0.01, ArrowUp: 0.01, PageDown: -0.05, PageUp: 0.05 };

// Faint guides at half and full tension, with the axis names in the corners.
function Axes({ x, y }: { x: string; y: string }) {
  return (
    <g>
      <line className="grid" x1={px(0)} y1={py(0.5)} x2={px(1)} y2={py(0.5)} />
      <line className="grid" x1={px(0)} y1={py(1)} x2={px(1)} y2={py(1)} />
      <text className="math-text" x={px(0)} y={py(1) - 3}>{y}</text>
      <text className="math-text" x={px(1)} y={py(0) + 11} textAnchor="end">{x}</text>
    </g>
  );
}

export function EscalationPlot({ params = ESCALATION, chapters, measured, onClimax, limits = [0.7, 0.95], axes }: {
  params?: Escalation;
  chapters: number;
  measured?: { target: number; tension: number }[];
  onClimax?: (climax: number) => void;
  limits?: readonly [number, number];
  axes?: boolean;
}) {
  const curve = Array.from({ length: 121 }, (_, i) => i / 120)
    .map((tau, i) => `${i ? 'L' : 'M'}${px(tau)} ${py(escalation(tau, params))}`)
    .join(' ');
  const targets = chapterTargets(chapters, params);
  const peak = climaxChapter(chapters, params);
  const label = `Target tension over ${chapters} chapters, climax at chapter ${peak}${measured ? ', with measured chapter tension' : ''}`;
  const set = (value: number) => onClimax?.(fix(Math.min(limits[1], Math.max(limits[0], value))));
  const drag = (event: PointerEvent<SVGSVGElement>) => {
    if (event.type === 'pointerdown') event.currentTarget.setPointerCapture(event.pointerId);
    else if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    set(tauAt(event.currentTarget, event.clientX));
  };
  const key = (event: KeyboardEvent) => {
    if (event.key === 'Home') set(limits[0]);
    else if (event.key === 'End') set(limits[1]);
    else if (STEPS[event.key]) set(params.climax + STEPS[event.key]);
    else return;
    event.preventDefault();
  };

  return (
    <svg
      viewBox="0 0 300 126"
      role={onClimax ? 'group' : 'img'}
      aria-label={label}
      className={onClimax ? 'plot-drag' : undefined}
      onPointerDown={onClimax ? drag : undefined}
      onPointerMove={onClimax ? drag : undefined}
    >
      {axes && <Axes x="τ" y="T" />}
      <line className="stroke" x1={px(0)} y1={py(0)} x2={px(1)} y2={py(0)} />
      <line className="stroke" x1={px(params.climax)} y1={py(0)} x2={px(params.climax)} y2={py(1)} strokeDasharray="2 3" />
      {!onClimax && <text x={px(params.climax) + 4} y={py(1) + 8}>φ</text>}
      <path className="accent-stroke" d={curve} opacity=".55" />
      {targets.map((target, i) => <circle key={i} className="dot" cx={px((i + 1) / chapters)} cy={py(target)} r="1.8" />)}
      {measured?.map((m, i) => (
        <g key={i}>
          <line className="stroke" x1={px((i + 1) / chapters)} y1={py(m.target)} x2={px((i + 1) / chapters)} y2={py(m.tension)} />
          <circle className="ink-dot" cx={px((i + 1) / chapters)} cy={py(m.tension)} r="2.2" />
        </g>
      ))}
      {onClimax && (
        <g
          className="phi-handle"
          role="slider"
          tabIndex={0}
          aria-label="Climax"
          aria-valuemin={limits[0]}
          aria-valuemax={limits[1]}
          aria-valuenow={params.climax}
          aria-valuetext={`Chapter ${peak} of ${chapters}`}
          onKeyDown={key}
        >
          <circle className="phi-hit" cx={px(params.climax)} cy={py(1)} r="12" />
          <circle className="phi-knob" cx={px(params.climax)} cy={py(1)} r="4.5" />
          <text x={px(params.climax) + (params.climax > 0.88 ? -9 : 9)} y={py(1) + 3} textAnchor={params.climax > 0.88 ? 'end' : 'start'}>φ {peak}</text>
        </g>
      )}
    </svg>
  );
}

export function ThreadLanes({ threads, chapters, k, closed = [], onScrub, gamma = PRESSURE.gamma }: {
  threads: readonly Thread[];
  chapters: number;
  k: number;
  closed?: readonly string[];
  onScrub?: (k: number) => void;
  gamma?: number;
}) {
  const done = new Set(closed);
  const x = (chapter: number) => px(chapter / chapters);
  const gap = Math.min(20, 100 / Math.max(threads.length, 1));
  const scrub = onScrub
    ? (event: PointerEvent<SVGSVGElement>) => onScrub(Math.min(chapters, Math.max(1, Math.round(tauAt(event.currentTarget, event.clientX) * chapters))))
    : undefined;

  return (
    <svg viewBox="0 0 300 126" role="img" aria-label={`Pressure on ${threads.length} threads at chapter ${k} of ${chapters}`} className={onScrub ? 'plot-scrub' : undefined} onPointerMove={scrub} onPointerDown={scrub}>
      <line className="stroke" x1={x(k)} y1="4" x2={x(k)} y2="122" strokeDasharray="2 3" />
      {threads.map((thread, i) => {
        const y = 14 + i * gap;
        const pressure = done.has(thread.key) ? 0 : threadPressure(thread, k, gamma);
        const reach = Math.min(k, thread.closes);
        return (
          <g key={`${thread.key}-${i}`}>
            <text x={x(thread.opens)} y={y - 4}>{thread.key}</text>
            <line className="stroke" x1={x(thread.opens)} y1={y} x2={x(thread.closes)} y2={y} />
            {k >= thread.opens && <line className="accent-stroke" x1={x(thread.opens)} y1={y} x2={x(reach)} y2={y} opacity={fix(0.25 + 0.75 * pressure)} />}
            <circle className={done.has(thread.key) ? 'ink-dot' : 'dot'} cx={x(thread.closes)} cy={y} r={pressure >= PRESSURE.threshold ? 3 : 1.8} />
          </g>
        );
      })}
    </svg>
  );
}

export function EnergyBars({ signals, threads, weights = ENERGY, terms, labels = true, active = null, onHover }: {
  signals: readonly ChapterSignal[];
  threads: number;
  weights?: typeof ENERGY;
  terms?: Terms;
  labels?: boolean;
  active?: number | null;
  onHover?: (chapter: number | null) => void;
}) {
  const energies = signals.map(signal => chapterEnergy(signal, threads, weights, terms));
  const score = literature(signals, threads, weights, terms);
  const top = Math.max(0.25, ...energies.map(e => e.arc + e.continuity + e.threads)) * 1.1;
  const bar = (value: number) => fix((value / top) * 86);
  const n = Math.max(signals.length, 1);
  // Bars thin out for long books so neighbours never touch.
  const width = { strokeWidth: fix(Math.min(10, (284 / n) * 0.62)), strokeLinecap: 'butt' as const };

  return (
    <svg viewBox="0 0 300 126" role="img" aria-label={`Per-chapter narrative energy; Literature score ${score.index.toFixed(2)}`} onPointerLeave={onHover && (() => onHover(null))}>
      <line className="stroke" x1={px(0)} y1="118" x2={px(1)} y2="118" />
      {energies.map((e, i) => {
        const x = px((i + 0.5) / n);
        const arc = bar(e.arc);
        const facts = bar(e.continuity);
        const debt = bar(e.threads);
        return (
          <g key={i} opacity={active === null || active === i ? 1 : 0.3}>
            <line className="accent-stroke bar" x1={x} y1="118" x2={x} y2={118 - arc} style={width} />
            <line className="accent-stroke bar" x1={x} y1={118 - arc} x2={x} y2={118 - arc - facts} style={width} opacity=".45" />
            <line className="stroke bar" x1={x} y1={118 - arc - facts} x2={x} y2={118 - arc - facts - debt} style={width} />
            {onHover && <rect className="plot-hit" x={px(i / n)} y="0" width={fix(284 / n)} height="126" onPointerEnter={() => onHover(i)} />}
          </g>
        );
      })}
      {labels && (
        <>
          <text x="292" y="10" textAnchor="end" className="accent-text"><tspan className="math-text">𝓛</tspan> = {score.index.toFixed(2)}</text>
          <text x="292" y="22" textAnchor="end">E = {score.energy.toFixed(2)}</text>
        </>
      )}
    </svg>
  );
}

// w(k, j) for every earlier chapter j, stacked as recency e^(−λ(k−j)) under overlap μJ.
// The `keep` heaviest are recalled in full; the rest fade to the rule colour.
export function memoryParts(k: number, overlaps: readonly number[], lambda: number, mu: number) {
  return overlaps.map((overlap, i) => {
    const total = memoryWeight(k, i + 1, overlap, lambda, mu);
    return { recency: total - mu * overlap, overlap: mu * overlap, total };
  });
}

export function MemoryBars({ k, overlaps, lambda, mu, keep, active = null, onHover }: {
  k: number;
  overlaps: readonly number[];
  lambda: number;
  mu: number;
  keep: number;
  active?: number | null;
  onHover?: (chapter: number | null) => void;
}) {
  const parts = memoryParts(k, overlaps, lambda, mu);
  const recalled = new Set([...parts.keys()].sort((a, b) => parts[b].total - parts[a].total).slice(0, keep));
  const peak = Math.max(...parts.map(part => part.total), 1e-9);
  const h = (value: number) => fix((value / peak) * 104);
  const width = { strokeWidth: fix(Math.min(9, (284 / k) * 0.55)), strokeLinecap: 'butt' as const };

  return (
    <svg viewBox="0 0 300 126" role="img" aria-label={`Memory weights for chapter ${k}; the ${keep} highest are recalled in full`} onPointerLeave={onHover && (() => onHover(null))}>
      <line className="grid" x1={px(0)} y1={py(0.5)} x2={px(1)} y2={py(0.5)} />
      <line className="stroke" x1={px(0)} y1={py(0)} x2={px(1)} y2={py(0)} />
      {parts.map((part, i) => {
        const x = px((i + 1) / k);
        const kept = recalled.has(i);
        return (
          <g key={i} opacity={active === null || active === i ? 1 : 0.3}>
            <line className={kept ? 'accent-stroke bar' : 'stroke bar'} x1={x} y1={py(0)} x2={x} y2={py(0) - h(part.recency)} style={width} />
            <line className={kept ? 'accent-stroke bar' : 'stroke bar'} x1={x} y1={py(0) - h(part.recency)} x2={x} y2={py(0) - h(part.total)} style={width} opacity=".45" />
            {onHover && <rect className="plot-hit" x={fix(x - 142 / k)} y="0" width={fix(284 / k)} height="126" onPointerEnter={() => onHover(i)} />}
          </g>
        );
      })}
      <circle className="ink-dot" cx={px(1)} cy={py(0)} r="3" />
      <text x={px(1)} y={py(0) + 10} textAnchor="end">k = {k}</text>
    </svg>
  );
}
