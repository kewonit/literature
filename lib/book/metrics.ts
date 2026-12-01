import type { Chapter } from '@/lib/db/schema';
import { ENERGY, literature, type ChapterSignal } from '@/lib/math/coherence';
import type { Thread } from './schema';
import { DEFAULT_FORMULAS, sigmaOf, type Formulas } from './settings';

// D_k counts threads due by chapter k that no chapter up to k has paid off.
export function chapterSignals(threads: readonly Thread[], chapters: readonly Chapter[]): ChapterSignal[] {
  const closed = new Set<string>();
  return chapters.map(chapter => {
    chapter.closed.forEach(key => closed.add(key));
    return {
      target: chapter.target,
      tension: chapter.tension,
      claims: chapter.claims,
      contradictions: chapter.contradictions,
      overdue: threads.filter(thread => thread.closes <= chapter.index && !closed.has(thread.key)).length,
    };
  });
}

// The weights and terms a book is scored with follow the formulas it was written with.
export function scoring(formulas: Formulas = DEFAULT_FORMULAS) {
  return { weights: { ...ENERGY, sigma: sigmaOf(formulas) }, terms: { arc: formulas.escalation.on } };
}

export function bookCoherence(threads: readonly Thread[], chapters: readonly Chapter[], formulas: Formulas = DEFAULT_FORMULAS) {
  const { weights, terms } = scoring(formulas);
  return literature(chapterSignals(threads, chapters), threads.length, weights, terms);
}
