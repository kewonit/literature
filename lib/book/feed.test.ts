import assert from 'node:assert/strict';
import test from 'node:test';

import { FEED_LIMITS, feedOf } from './feed';
import type { Bible } from './schema';

const bible: Bible = {
  title: 'Salt Ledger', logline: 'A keeper finds letters.', genre: '', pov: '', tense: 'past', setting: 'An island in winter.', style: '', rules: [], cover: '',
  characters: [{ name: 'Mara', role: 'Archivist', want: 'To finish the job', flaw: '', voice: '', look: '' }, { name: 'Tor', role: 'Her father', want: 'Silence.', flaw: '', voice: '', look: '' }],
};
const beat = (index: number) => ({ index, title: `C${index}`, summary: `Summary ${index}.`, goal: '', conflict: '', outcome: '', location: '', characters: ['Mara'], threads: [], target: 0.5 });

test('the feed follows what the worker has saved, from the idea to the latest chapter', () => {
  const idea = feedOf({ prompt: 'A kid is stuck in a tree.', total: 6 });
  assert.deepEqual([idea.stage, idea.version, idea.paragraphs], ['idea', 'idea', ['A kid is stuck in a tree.']]);

  const planned = feedOf({ prompt: 'x', bible, total: 6 });
  assert.equal(planned.stage, 'bible');
  assert.equal(planned.heading, 'Salt Ledger');
  assert.deepEqual(planned.paragraphs, ['A keeper finds letters.', 'An island in winter.', 'Mara. Archivist. To finish the job.', 'Tor. Her father. Silence.']);

  const outlined = feedOf({ prompt: 'x', bible, beats: [beat(1), beat(2)], total: 2 });
  assert.equal(outlined.stage, 'outline');
  assert.deepEqual(outlined.paragraphs, ['Chapter 1. C1. Summary 1.', 'Chapter 2. C2. Summary 2.']);

  const writing = feedOf({ prompt: 'x', bible, beats: [beat(1)], last: { index: 3, title: 'Low Water', text: 'One *two*.\n\nThree.' }, total: 6 });
  assert.deepEqual([writing.stage, writing.version, writing.chapter, writing.heading, writing.paragraphs], ['chapter', 'ch3', 3, 'Low Water', ['One two.', 'Three.']]);
});

test('the feed stays small: few paragraphs, each cut at a word', () => {
  const text = Array.from({ length: 30 }, (_, i) => `Paragraph ${i} ${'word '.repeat(200)}`).join('\n\n');
  const feed = feedOf({ prompt: 'x', last: { index: 1, title: 'T', text }, total: 1 });
  assert.equal(feed.paragraphs.length, FEED_LIMITS.paragraphs);
  assert.ok(feed.paragraphs.every(p => p.length <= FEED_LIMITS.chars + 1 && p.endsWith('…')));
});
