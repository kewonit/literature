// The physical page plan of a book, following print conventions:
//
//   0 front cover · 1 front endpaper · 2 half-title · 3 blank · 4 title · 5 copyright
//   6 contents · 7 blank · 8… chapters · colophon · [blank] · back endpaper · back cover
//
// A long contents runs on over the blank verso, and further pages if it must.
//
// With the cover shown alone, odd indexes are versos (left) and even indexes are
// rectos (right), so chapter one opens on a recto and the total is always even.

export type PageKind = 'cover' | 'endpaper' | 'half' | 'blank' | 'title' | 'copyright' | 'contents' | 'chapter' | 'colophon' | 'back';

export type PageSpec = {
  index: number;
  kind: PageKind;
  side: 'recto' | 'verso';
  hard: boolean;
  folio?: number;
  chapter?: number;
  offset?: number;
  opener?: boolean;
  part?: number;
};

// Contents rows that fit under the heading on the first page, and on each page after it.
// Type and margins scale with the page width, so these hold at every size.
export const CONTENTS_ROWS = { first: 15, rest: 18 };

export function contentsPageCount(chapters: number) {
  return chapters <= CONTENTS_ROWS.first ? 1 : 1 + Math.ceil((chapters - CONTENTS_ROWS.first) / CONTENTS_ROWS.rest);
}

export function contentsPart<T>(entries: readonly T[], part: number) {
  const start = part === 0 ? 0 : CONTENTS_ROWS.first + (part - 1) * CONTENTS_ROWS.rest;
  return entries.slice(start, part === 0 ? CONTENTS_ROWS.first : start + CONTENTS_ROWS.rest);
}

const HARD = new Set<PageKind>(['cover', 'endpaper', 'back']);

// chapterStarts are column indexes in the chapter flow; bodyPages is its column count.
export function bookPages(chapterStarts: readonly number[], bodyPages: number): PageSpec[] {
  const parts = contentsPageCount(chapterStarts.length);
  const kinds: Omit<PageSpec, 'index' | 'side' | 'hard'>[] = [
    ...(['cover', 'endpaper', 'half', 'blank', 'title', 'copyright'] as const).map(kind => ({ kind })),
    ...Array.from({ length: parts }, (_, part) => ({ kind: 'contents' as const, part })),
  ];
  // Chapter one opens on a recto.
  if (kinds.length % 2 === 1) kinds.push({ kind: 'blank' });
  for (let column = 0; column < bodyPages; column++) {
    const chapter = chapterStarts.findLastIndex(start => start <= column);
    if (chapter < 0) continue;
    const offset = column - chapterStarts[chapter];
    kinds.push({ kind: 'chapter', chapter, offset, opener: offset === 0 });
  }
  kinds.push({ kind: 'colophon' });
  // The back endpaper must be a recto so the back cover closes the book on the left.
  if (kinds.length % 2 === 1) kinds.push({ kind: 'blank' });
  kinds.push({ kind: 'endpaper' }, { kind: 'back' });

  return kinds.map((spec, index) => ({
    ...spec,
    index,
    side: index % 2 === 0 ? 'recto' : 'verso',
    hard: HARD.has(spec.kind),
    folio: spec.kind === 'chapter' && !spec.opener ? folioOf(index) : undefined,
  }));
}

// Printed page numbers count from the half-title, which is page 1.
export function folioOf(index: number) {
  return index - 1;
}

export function contents(pages: readonly PageSpec[]) {
  return pages.filter(page => page.kind === 'chapter' && page.opener).map(page => ({ chapter: page.chapter!, index: page.index, folio: folioOf(page.index) }));
}
