import assert from 'node:assert/strict';
import test from 'node:test';

import { estimateBook, IMAGE_COVER_USD } from './estimate';
import { chapterCount, chapterWords, DEFAULT_FORMULAS, type Formulas } from './settings';

const book = (pages: number, formulas: Formulas = DEFAULT_FORMULAS, cover: 'type' | 'image' = 'type') => ({ pages, cover, formulas });

test('a longer book costs more and takes longer', () => {
  const small = estimateBook(book(50), false);
  const long = estimateBook(book(200), false);
  assert.equal(small.chapters, 11);
  assert.ok(long.usd > small.usd && long.minutes > small.minutes);
  assert.ok(long.usd < 0.5, `200 pages off-peak should stay cheap, got ${long.usd}`);
});

test('turning Literature off or loosening it saves money; peak hours double the price', () => {
  const normal = estimateBook(book(100), false).usd;
  const off = estimateBook(book(100, { ...DEFAULT_FORMULAS, literature: { on: false, strictness: 'Normal' } }), false).usd;
  const strict = estimateBook(book(100, { ...DEFAULT_FORMULAS, literature: { on: true, strictness: 'Strict' } }), false).usd;
  assert.ok(off < normal && normal < strict);
  assert.ok(Math.abs(estimateBook(book(100), true).usd - 2 * normal) < 1e-9);
});

test('an image cover adds its fixed price', () => {
  assert.ok(Math.abs(estimateBook(book(60, DEFAULT_FORMULAS, 'image'), false).usd - estimateBook(book(60), false).usd - IMAGE_COVER_USD) < 1e-9);
});

test('a five-page book has three short chapters; long books keep chapters near 1,200 words', () => {
  assert.equal(chapterCount(5), 3);
  assert.equal(chapterWords(5), 450);
  assert.equal(chapterCount(50), 11);
  for (const pages of [60, 100, 200]) assert.ok(Math.abs(chapterWords(pages) - 1200) <= 100, `${pages} pages`);
  assert.ok(estimateBook(book(5), false).usd < estimateBook(book(50), false).usd);
});
