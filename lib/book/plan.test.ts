import assert from 'node:assert/strict';
import test from 'node:test';

import { tail, threadDirectives } from './memory';
import { outlineBrief, validateOutline } from './plan';
import type { Bible, Outline } from './schema';
import { DEFAULT_FORMULAS, type Formulas } from './settings';
import { writerPrompt, writerSystem } from './write';

const bible: Bible = {
  title: 'Salt Ledger',
  logline: '',
  genre: '',
  pov: 'third person limited',
  tense: 'past',
  setting: '',
  style: '',
  rules: [],
  cover: '',
  characters: [
    { name: 'Mara Voss', role: '', want: '', flaw: '', voice: '', look: '' },
    { name: 'Teo', role: '', want: '', flaw: '', voice: '', look: '' },
  ],
};

const beat = (index: number, threads: string[], characters = ['Mara']) => ({
  index, title: `C${index}`, summary: '', goal: '', conflict: '', outcome: '', location: 'Harbor', characters, threads,
});

test('a well-formed outline has no problems', () => {
  const outline: Outline = {
    threads: [{ key: 'letter', label: 'Who wrote the letter', opens: 1, closes: 3 }, { key: 'debt', label: 'The debt', opens: 2, closes: 3 }],
    beats: [beat(1, ['letter']), beat(2, ['debt'], ['Teo', 'Mara Voss']), beat(3, ['letter', 'debt'])],
  };
  assert.deepEqual(validateOutline(outline, bible, 3), []);
});

test('the validator reports count, ledger and cast problems', () => {
  const outline: Outline = {
    threads: [{ key: 'letter', label: '', opens: 2, closes: 2 }, { key: 'debt', label: '', opens: 1, closes: 3 }],
    beats: [beat(1, ['ghost']), beat(2, ['letter'], ['Elara'])],
  };
  const problems = validateOutline(outline, bible, 3).join('\n');
  assert.match(problems, /Expected exactly 3 beats/);
  assert.match(problems, /Unknown characters Elara/);
  assert.match(problems, /"letter" opens 2 and closes 2/);
  assert.match(problems, /"debt" must be listed in chapter 1/);
  assert.match(problems, /undefined threads: ghost/);
});

test('thread directives plant, advance, pay off and chase overdue threads', () => {
  const threads = [
    { key: 'a', label: 'A', opens: 3, closes: 9 },
    { key: 'b', label: 'B', opens: 1, closes: 5 },
    { key: 'c', label: 'C', opens: 1, closes: 4 },
    { key: 'd', label: 'D', opens: 1, closes: 3 },
  ];
  const lines = threadDirectives(4, threads, new Set(['d'])).join('\n');
  assert.match(lines, /Pay off "C"/);
  assert.match(lines, /Advance "B"/);
  assert.doesNotMatch(lines, /"A"|"D"/);
  assert.match(threadDirectives(6, threads, new Set()).join('\n'), /Overdue: pay off "B"/);
});

test('tail keeps whole paragraphs from the end', () => {
  assert.equal(tail('one two\n\nthree four\n\nfive six', 3), 'three four\n\nfive six');
});

const off: Formulas = {
  literature: { on: false, strictness: 'Normal' },
  escalation: { on: false, climax: 0.86, waves: 3 },
  threads: { on: false },
};

test('the outline brief follows the formulas and the chosen ending', () => {
  const on = outlineBrief(bible, 12, { story: {}, formulas: DEFAULT_FORMULAS });
  assert.match(on, /target tension/);
  assert.match(on, /Also plan 4 narrative threads/);
  assert.match(on, /pays off in chapter \d+, the climax/);

  const tuned = outlineBrief(bible, 12, { story: {}, formulas: { ...DEFAULT_FORMULAS, threads: { on: true, count: 6 }, escalation: { on: true, climax: 0.7, waves: 1 } } });
  assert.match(tuned, /Also plan 6 narrative threads/);
  assert.notEqual(tuned.match(/target:\n(.*)/)?.[1], on.match(/target:\n(.*)/)?.[1]);

  const bare = outlineBrief(bible, 12, { story: { ending: 'Bittersweet' }, formulas: off });
  assert.doesNotMatch(bare, /target tension|narrative threads|climax/);
  assert.match(bare, /"threads": \[\] \(this book has no planned threads\)/);
  assert.match(bare, /bittersweet ending/);
});

test('the validator enforces the chosen thread count', () => {
  const outline: Outline = { threads: [], beats: [beat(1, []), beat(2, []), beat(3, [])] };
  assert.deepEqual(validateOutline(outline, bible, 3, 0), []);
  assert.match(validateOutline(outline, bible, 3, 2).join('\n'), /Expected exactly 2 threads, got 0/);
});

test('the writer drops target tension and threads when their formulas are off', () => {
  const beats = [1, 2].map(index => ({ ...beat(index, []), target: 0.5 }));
  const threads = [{ key: 'letter', label: 'Who wrote it', opens: 1, closes: 2 }];
  const on = { id: 'x', bible, beats, threads };
  assert.match(writerPrompt(on, 1, [], []), /Target tension: 0.5/);
  assert.match(writerSystem(on), /# Threads/);

  const bare = { id: 'x', bible, beats, threads: [], settings: { story: { ending: 'Open' as const, audience: 'Children' as const }, formulas: off } };
  assert.doesNotMatch(writerPrompt(bare, 2, [], []), /Target tension/);
  assert.match(writerPrompt(bare, 2, [], []), /land an open ending/);
  assert.doesNotMatch(writerSystem(bare), /# Threads/);
  assert.match(writerSystem(bare), /readers aged 8 to 12/);
});
