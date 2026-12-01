import assert from 'node:assert/strict';
import test from 'node:test';

import { bookPages, contents, contentsPageCount, contentsPart, CONTENTS_ROWS, folioOf } from './layout';

const starts = [0, 6, 13, 19];

test('the page plan has an even total with covers and endpapers in place', () => {
  for (const body of [24, 25]) {
    const pages = bookPages(starts, body);
    assert.equal(pages.length % 2, 0, `body ${body}`);
    assert.equal(pages[0].kind, 'cover');
    assert.equal(pages[1].kind, 'endpaper');
    assert.equal(pages.at(-1)!.kind, 'back');
    assert.equal(pages.at(-2)!.kind, 'endpaper');
    assert.equal(pages.at(-2)!.side, 'recto');
    assert.ok(pages.filter(page => page.hard).every(page => ['cover', 'endpaper', 'back'].includes(page.kind)));
  }
});

test('chapter one opens on a recto and every column becomes one page', () => {
  const pages = bookPages(starts, 24);
  const chapters = pages.filter(page => page.kind === 'chapter');
  assert.equal(chapters.length, 24);
  assert.equal(chapters[0].side, 'recto');
  assert.equal(chapters[0].opener, true);
  assert.deepEqual(chapters.filter(page => page.opener).map(page => page.chapter), [0, 1, 2, 3]);
  assert.deepEqual(chapters.map(page => page.offset).slice(5, 8), [5, 0, 1]);
});

test('folios run in order, skip openers and start at the half-title', () => {
  const pages = bookPages(starts, 24);
  assert.equal(folioOf(2), 1);
  const folios = pages.filter(page => page.folio !== undefined).map(page => page.folio!);
  assert.ok(folios.every((folio, i) => i === 0 || folio > folios[i - 1]));
  assert.ok(pages.filter(page => page.opener).every(page => page.folio === undefined));
});

test('contents lists each chapter at the page where it opens', () => {
  const pages = bookPages(starts, 24);
  const list = contents(pages);
  assert.equal(list.length, 4);
  for (const entry of list) {
    assert.equal(pages[entry.index].chapter, entry.chapter);
    assert.equal(pages[entry.index].opener, true);
    assert.equal(entry.folio, entry.index - 1);
  }
});

test('a long contents runs on over the next pages and chapter one stays on a recto', () => {
  for (const count of [4, CONTENTS_ROWS.first, CONTENTS_ROWS.first + 1, 20, CONTENTS_ROWS.first + CONTENTS_ROWS.rest + 1]) {
    const many = Array.from({ length: count }, (_, i) => i * 3);
    const pages = bookPages(many, count * 3);
    const parts = pages.filter(page => page.kind === 'contents');
    assert.equal(parts.length, contentsPageCount(count), `count ${count}`);
    assert.equal(parts[0].index, 6);
    assert.deepEqual(parts.map(page => page.part), parts.map((_, i) => i));
    assert.equal(pages.find(page => page.kind === 'chapter')!.side, 'recto');
    const list = contents(pages);
    assert.deepEqual(parts.flatMap(page => contentsPart(list, page.part!)), list);
  }
  assert.equal(contentsPageCount(20), 2);
  assert.equal(bookPages(Array.from({ length: 20 }, (_, i) => i * 3), 60)[7].kind, 'contents');
});
