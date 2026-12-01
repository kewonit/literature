import assert from 'node:assert/strict';
import test from 'node:test';

import { accept, isProse, mask, unmask } from './rewrite';

test('citations, math, values, labels and numbers survive a round trip untouched', () => {
  const text = 'Best-of-3 raised $cal(L)$ from #f(by("open").mean.literature) to 0.40 on 4 of 4 premises @smith2006curse, see @fig-cost <x>.';
  const { masked, kept } = mask(text);
  assert.doesNotMatch(masked, /\$|#f|@smith|0\.40|<x>/);
  assert.equal(unmask(masked, kept), text);
});

test('a rewrite is accepted only if every placeholder comes back exactly once', () => {
  const { masked, kept } = mask('Selection raised the score by 0.22 @smith2006curse.');
  assert.ok(accept(masked, 'The score went up by ⟦0⟧ under selection ⟦1⟧.', kept.length));
  assert.ok(!accept(masked, 'The score went up under selection ⟦1⟧.', kept.length));
  assert.ok(!accept(masked, 'Up by ⟦0⟧ ⟦0⟧ ⟦1⟧ and more words here.', kept.length));
  assert.ok(!accept(masked, 'Up by ⟦0⟧ ⟦1⟧ ⟦2⟧ with extra words.', kept.length));
});

test('only running prose is sent for rewording', () => {
  assert.ok(isProse('Large language models write fluent paragraphs.'));
  assert.ok(isProse('*Course correction.* Let the error be measured.'));
  assert.ok(!isProse('= Introduction'));
  assert.ok(!isProse('#figure(image("x.svg"))'));
  assert.ok(!isProse('- *Sample size.* The analysis covers four premises.'));
  assert.ok(!isProse('$ T(tau) = h $'));
});
