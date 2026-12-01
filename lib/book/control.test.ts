import assert from 'node:assert/strict';
import test from 'node:test';

import { draftEnergy, overdueAfter, pickDraft, steer } from './control';

const chapter = (index: number, target: number, tension: number, contradictions = 0) => ({ index, target, tension, contradictions });

test('course correction aims against the last error and its running sum', () => {
  assert.deepEqual(steer(0.5, []), { aim: 0.5, error: 0, notes: [] });
  const hot = steer(0.5, [chapter(1, 0.3, 0.6)]);
  assert.ok(Math.abs(hot.error - 0.3) < 1e-9);
  assert.ok(hot.aim < 0.5 && hot.aim >= 0);
  assert.match(hot.notes.join(' '), /more tense/);
  const cold = steer(0.5, [chapter(1, 0.6, 0.3), chapter(2, 0.7, 0.4, 2)]);
  assert.ok(cold.aim > 0.5);
  assert.match(cold.notes.join(' '), /calmer/);
  assert.match(cold.notes.join(' '), /broke 2 established facts/);
  assert.equal(steer(0.5, [chapter(1, 0.4, 0.45)]).notes.length, 0);
  assert.equal(steer(0.98, [chapter(1, 0.9, 0.2)]).aim, 1);
});

test('draft selection prefers on-target, consistent drafts that pay off their threads', () => {
  const threads = [{ key: 'letter', label: '', opens: 1, closes: 2 }];
  assert.equal(overdueAfter(2, threads, new Set(), []), 1);
  assert.equal(overdueAfter(2, threads, new Set(), ['letter']), 0);
  const base = { tension: 0.5, claims: 10, contradictions: 0, closed: ['letter'] };
  const good = draftEnergy(2, 0.5, base, threads, new Set());
  const drifted = draftEnergy(2, 0.5, { ...base, tension: 0.9 }, threads, new Set());
  const broken = draftEnergy(2, 0.5, { ...base, contradictions: 2 }, threads, new Set());
  const late = draftEnergy(2, 0.5, { ...base, closed: [] }, threads, new Set());
  assert.equal(good, 0);
  assert.ok(drifted > good && broken > good && late > good);
  assert.equal(pickDraft([drifted, good, broken]), 1);
  assert.equal(pickDraft([0.2, 0.2]), 0);
});
