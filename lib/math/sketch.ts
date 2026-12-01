import type { Thread } from '@/lib/book/schema';
import type { ChapterSignal } from './coherence';
import { chapterTargets, ESCALATION, type Escalation } from './escalation';

// Previews for a book that does not exist yet, so /new can draw the formulas
// for the length and settings the reader has chosen.

const NAMES = ['central', 'secret', 'promise', 'debt', 'rival', 'letter', 'map', 'oath'];
const frac = (value: number) => value - Math.floor(value);

// Threads laid out the way the planner is told to: most open in the first half and
// pay off in the second, and the central thread pays off at the climax.
export function sketchThreads(chapters: number, count: number, climax: number): Thread[] {
  const n = Math.max(chapters, 3);
  return Array.from({ length: count }, (_, i) => {
    if (i === 0) return { key: NAMES[0], label: '', opens: 1, closes: Math.min(n, Math.max(2, climax)) };
    const opens = Math.max(1, Math.round(1 + frac(i * 0.618) * (n * 0.45)));
    const reach = Math.round(n * (0.5 + 0.48 * frac(i * 0.382 + 0.3)));
    return { key: NAMES[i % NAMES.length], label: '', opens, closes: Math.min(n, Math.max(opens + 2, reach)) };
  });
}

const DRIFT = [0.05, -0.04, 0.08, -0.02, 0.1, -0.06, 0.03, -0.09, 0.02, 0.07, -0.03];

// A plausible measured book: some drift from the arc, a few broken facts that more
// continuity rounds repair, and one late payoff when threads are on.
export function sampleSignals(chapters: number, { params = ESCALATION, rounds = 2, threads = true }: { params?: Escalation; rounds?: number; threads?: boolean } = {}): ChapterSignal[] {
  const late = Math.round(chapters * 0.82);
  return chapterTargets(chapters, params).map((target, i) => ({
    target,
    tension: Math.min(1, Math.max(0, target + DRIFT[i % DRIFT.length])),
    claims: 9 + (i % 4),
    contradictions: i % 7 === 6 ? Math.max(0, 4 - rounds) : 0,
    overdue: threads && i === late ? 1 : 0,
  }));
}
