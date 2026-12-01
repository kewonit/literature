import assert from 'node:assert/strict';
import test from 'node:test';

import { chapterEnergy, jaccard, literature, memoryWeight, threadPressure } from './coherence';
import { chapterTargets, climaxChapter, ESCALATION, escalation } from './escalation';

test('escalation starts at the hook, peaks at the climax and settles to the rest floor', () => {
  assert.ok(Math.abs(escalation(0) - ESCALATION.hook) < 1e-9);
  assert.ok(Math.abs(escalation(ESCALATION.climax) - 1) < 1e-9);
  assert.ok(escalation(1) < 0.35 && escalation(1) > ESCALATION.rest);
});

test('escalation is continuous at the climax and stays in [0, 1]', () => {
  const eps = 1e-6;
  assert.ok(Math.abs(escalation(ESCALATION.climax - eps) - escalation(ESCALATION.climax + eps)) < 1e-3);
  for (let i = 0; i <= 200; i++) {
    const value = escalation(i / 200);
    assert.ok(value >= 0 && value <= 1, `T(${i / 200}) = ${value}`);
  }
});

test('the release term makes rising action breathe instead of climbing monotonically', () => {
  const samples = Array.from({ length: 87 }, (_, i) => escalation(i / 100));
  const dips = samples.filter((value, i) => i > 0 && value < samples[i - 1]).length;
  assert.ok(dips > 0);
  assert.ok(escalation(0.8) > escalation(0.3));
});

test('chapter targets put the climax late and resolve in the last chapter', () => {
  assert.equal(chapterTargets(11).length, 11);
  for (const n of [11, 18, 24]) assert.ok(Math.abs(climaxChapter(n) - ESCALATION.climax * n) <= 1, `climax of ${n}`);
  assert.ok(chapterTargets(24)[23] < 0.35);
});

test('memory weight decays with distance and rises with overlap', () => {
  assert.ok(memoryWeight(10, 9, 0) > memoryWeight(10, 3, 0));
  assert.ok(memoryWeight(10, 3, 0.8) > memoryWeight(10, 9, 0));
  assert.equal(jaccard(['Maren', 'Harbor'], ['maren', 'Lighthouse']), 1 / 3);
});

test('thread pressure grows from 0 at opening to 1 at the deadline', () => {
  const thread = { opens: 2, closes: 10 };
  assert.equal(threadPressure(thread, 1), 0);
  assert.equal(threadPressure(thread, 6), 0.25);
  assert.equal(threadPressure(thread, 10), 1);
});

test('chapter energy charges arc drift, contradictions and overdue threads', () => {
  const e = chapterEnergy({ target: 0.5, tension: 0.65, claims: 8, contradictions: 2, overdue: 1 }, 4);
  assert.ok(Math.abs(e.arc - 0.5) < 1e-9);
  assert.equal(e.continuity, 1);
  assert.equal(e.threads, 0.5);
});

test('the Literature score is e^(−E) and a flawless book scores 1', () => {
  const perfect = literature([{ target: 0.4, tension: 0.4, claims: 10, contradictions: 0, overdue: 0 }], 3);
  assert.equal(perfect.index, 1);
  const flawed = literature([
    { target: 0.4, tension: 0.55, claims: 8, contradictions: 2, overdue: 0 },
    { target: 0.9, tension: 0.9, claims: 10, contradictions: 0, overdue: 2 },
  ], 4);
  assert.ok(Math.abs(flawed.energy - (0.5 + 1 + 1) / 2) < 1e-9);
  assert.ok(Math.abs(flawed.index - Math.exp(-1.25)) < 1e-9);
});

test('the Literature score can drop its arc term and needs no threads', () => {
  const drifting = [{ target: 0.2, tension: 0.9, claims: 10, contradictions: 0, overdue: 0 }];
  assert.ok(literature(drifting, 0).index < 0.01);
  assert.equal(literature(drifting, 0, undefined, { arc: false }).index, 1);
});
