import assert from 'node:assert/strict';
import test from 'node:test';

import { normalizeSte, sentences, steCheck } from './ste';

test('sentences split after closing quotes and keep dialogue together', () => {
  assert.deepEqual(sentences('"You found us." He laughed. It was late!'), ['"You found us."', 'He laughed.', 'It was late!']);
});

test('the checker flags long sentences, dashes, contractions and long paragraphs', () => {
  const long = Array.from({ length: 30 }, () => 'word').join(' ') + '.';
  const rules = steCheck(`${long}\n\nShe stopped — then went on. It isn't far.\n\nIt ran. It sat. It ate. It slept. It woke. It sang. It left.`).issues.map(issue => issue.rule);
  assert.ok(rules.includes('length'));
  assert.ok(rules.includes('dash'));
  assert.ok(rules.includes('contraction'));
  assert.ok(rules.includes('paragraph'));
});

test('nouns in -ing are not verb forms', () => {
  const { issues } = steCheck('In the morning she found nothing in the building.');
  assert.equal(issues.filter(issue => issue.rule === 'ing').length, 0);
  assert.equal(steCheck('She was looking at the sea.').issues.filter(issue => issue.rule === 'ing').length, 1);
});

test('normalize replaces dashes, expands contractions and splits paragraphs', () => {
  const fixed = normalizeSte("She stopped — then she went on. It isn't far. I'm sure it's 1953–1954.\n\nIt ran. It sat. It ate. It slept. It woke. It sang. It left. It came.");
  assert.equal(fixed.includes('—'), false);
  assert.match(fixed, /She stopped, then she went on\./);
  assert.match(fixed, /It is not far\. I am sure it is 1953-1954\./);
  assert.equal(fixed.split('\n\n').length, 3);
  const blocking = steCheck(fixed).issues.filter(issue => ['dash', 'contraction', 'paragraph'].includes(issue.rule));
  assert.equal(blocking.length, 0);
});

test('long speeches split between sentences and keep their quotation marks balanced', () => {
  const speech = '"One. Two. Three. Four. Five. Six. Seven. Eight."';
  const parts = normalizeSte(`He said: ${speech}`).split('\n\n');
  assert.equal(parts.length, 2);
  for (const part of parts) assert.equal((part.match(/"/g) ?? []).length % 2, 0, part);
  const mixed = normalizeSte('"I went home," she said. "It was late. The road was dark." He nodded. "Fine." She left. "Goodbye." He sat. It rained.').split('\n\n');
  assert.ok(mixed.every(part => (part.match(/"/g) ?? []).length % 2 === 0));
});
