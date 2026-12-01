import { existsSync, readFileSync } from 'node:fs';
import { and, asc, desc, eq } from 'drizzle-orm';

import { db } from '@/lib/db';
import { books, chapters, facts, type Chapter } from '@/lib/db/schema';
import { normalize } from '@/lib/math/coherence';
import type { Bible, Beat, Coherence, Thread } from './schema';

export type Fact = { subject: string; predicate: string; object: string };

export function getBook(id: string) {
  return db.select().from(books).where(eq(books.id, id)).get();
}

// The image cover's bytes, if the book has one on disk.
export function readCover(id: string) {
  const file = getBook(id)?.cover;
  return file && existsSync(file) ? readFileSync(file) : undefined;
}

export function saveBook(id: string, patch: { bible?: Bible; beats?: Beat[]; threads?: Thread[]; metrics?: Coherence; cover?: string }) {
  db.update(books).set(patch).where(eq(books.id, id)).run();
}

export function listChapters(bookId: string) {
  return db.select().from(chapters).where(eq(chapters.bookId, bookId)).orderBy(asc(chapters.index)).all();
}

export function lastChapter(bookId: string) {
  return db.select().from(chapters).where(eq(chapters.bookId, bookId)).orderBy(desc(chapters.index)).limit(1).get();
}

export function saveChapter(chapter: Chapter, chapterFacts: Fact[]) {
  db.transaction(tx => {
    tx.delete(facts).where(and(eq(facts.bookId, chapter.bookId), eq(facts.chapter, chapter.index))).run();
    tx.insert(chapters).values(chapter).onConflictDoUpdate({ target: [chapters.bookId, chapters.index], set: chapter }).run();
    if (chapterFacts.length) {
      tx.insert(facts).values(chapterFacts.map(fact => ({ ...fact, bookId: chapter.bookId, chapter: chapter.index }))).run();
    }
  });
}

// Most recent facts about the given subjects, newest first.
export function factsAbout(bookId: string, subjects: string[], limit = 60): (Fact & { chapter: number })[] {
  const wanted = new Set(subjects.map(normalize));
  return db.select().from(facts).where(eq(facts.bookId, bookId)).orderBy(desc(facts.chapter)).all()
    .filter(fact => wanted.has(normalize(fact.subject)) || [...wanted].some(name => normalize(fact.subject).includes(name)))
    .slice(0, limit);
}

