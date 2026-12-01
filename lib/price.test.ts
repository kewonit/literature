import assert from 'node:assert/strict';
import test from 'node:test';

import { PAGES } from './book/settings';
import { bookCredits } from './price';

test('a book costs one credit per ten pages, rounded up', () => {
  assert.equal(bookCredits(60), 6);
  assert.equal(bookCredits(50), 5);
  assert.equal(bookCredits(55), 6);
  assert.equal(bookCredits(200), 20);
  assert.equal(bookCredits(PAGES.min), 1);
  for (let pages = PAGES.min; pages <= PAGES.max; pages += PAGES.step) assert.equal(bookCredits(pages), Math.ceil(pages / 10));
});
