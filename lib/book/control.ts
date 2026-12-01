import type { Chapter } from '@/lib/db/schema';
import { chapterEnergy, ENERGY, type ChapterSignal, type Terms } from '@/lib/math/coherence';
import type { Thread } from './schema';

// Closed-loop control of a book while it is written.
//
// Course correction: the tension the extractor measures on each finished chapter
// is compared with its target, and the next chapter aims past its own target by
// a proportional-integral correction:
//   e_j = t̂_j − T_j,   T*_k = clip(T_k − K_p·e_{k−1} − K_i·Σ_{j<k} e_j, 0, 1)
//
// Draft selection: several drafts of a chapter are scored with the chapter energy
// E_k of the Literature equation, and the lowest wins.

export const GAINS = { kp: 0.6, ki: 0.15, deadband: 0.08 };

export type Steer = { aim: number; error: number; notes: string[] };

export function steer(target: number, done: readonly Pick<Chapter, 'index' | 'target' | 'tension' | 'contradictions'>[], gains = GAINS): Steer {
  const sorted = [...done].sort((a, b) => a.index - b.index);
  const last = sorted.at(-1);
  if (!last) return { aim: target, error: 0, notes: [] };
  const errors = sorted.map(chapter => chapter.tension - chapter.target);
  const error = errors.at(-1)!;
  const sum = errors.reduce((total, value) => total + value, 0);
  const aim = Math.round(Math.min(1, Math.max(0, target - gains.kp * error - gains.ki * sum)) * 100) / 100;
  const notes: string[] = [];
  if (error > gains.deadband) notes.push(`Chapter ${last.index} read more tense (${last.tension}) than planned (${last.target}). Give this chapter more room to breathe before its turn.`);
  else if (error < -gains.deadband) notes.push(`Chapter ${last.index} read calmer (${last.tension}) than planned (${last.target}). Raise the stakes in this chapter.`);
  if (last.contradictions > 0) notes.push(`Chapter ${last.index} broke ${last.contradictions} established fact${last.contradictions > 1 ? 's' : ''}. Check every detail against the established facts.`);
  return { aim, error, notes };
}

export type Draft = { tension: number; claims: number; contradictions: number; closed: readonly string[] };

// D_k for a draft: threads due by chapter k that neither earlier chapters nor this draft paid off.
export function overdueAfter(k: number, threads: readonly Thread[], closedBefore: ReadonlySet<string>, closedNow: readonly string[]) {
  const closed = new Set([...closedBefore, ...closedNow]);
  return threads.filter(thread => thread.closes <= k && !closed.has(thread.key)).length;
}

export function draftEnergy(k: number, target: number, draft: Draft, threads: readonly Thread[], closedBefore: ReadonlySet<string>, weights = ENERGY, terms?: Terms) {
  const signal: ChapterSignal = { target, tension: draft.tension, claims: draft.claims, contradictions: draft.contradictions, overdue: overdueAfter(k, threads, closedBefore, draft.closed) };
  const e = chapterEnergy(signal, threads.length, weights, terms);
  return e.arc + e.continuity + e.threads;
}

// Index of the draft with the lowest energy; ties go to the earlier draft.
export function pickDraft(energies: readonly number[]) {
  return energies.reduce((best, energy, i) => (energy < energies[best] ? i : best), 0);
}
