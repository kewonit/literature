import type { Coherence, Thread } from '@/lib/book/schema';

export const MEMORY = { lambda: 0.35, mu: 1.2, keep: 6 };
export const PRESSURE = { gamma: 2, threshold: 0.5 };
// σ: tension tolerance, λ: cost of a contradiction, μ: cost of an overdue thread.
export const ENERGY = { sigma: 0.15, lambda: 4, mu: 2 };

export function jaccard(a: readonly string[], b: readonly string[]) {
  const left = new Set(a.map(normalize));
  const right = new Set(b.map(normalize));
  if (!left.size && !right.size) return 0;
  let shared = 0;
  for (const item of left) if (right.has(item)) shared++;
  return shared / (left.size + right.size - shared);
}

// w(k, j) = e^(−λ(k−j)) + μ·J(E_k, E_j)
export function memoryWeight(k: number, j: number, overlap: number, lambda = MEMORY.lambda, mu = MEMORY.mu) {
  return Math.exp(-lambda * (k - j)) + mu * overlap;
}

// P_i(k) = ((k − s_i) / (d_i − s_i))^γ for a thread opened at s_i and due at d_i.
export function threadPressure(thread: Pick<Thread, 'opens' | 'closes'>, k: number, gamma = PRESSURE.gamma) {
  if (k < thread.opens) return 0;
  const progress = (k - thread.opens) / Math.max(thread.closes - thread.opens, 1);
  return Math.pow(Math.min(1, Math.max(0, progress)), gamma);
}

export type ChapterSignal = { target: number; tension: number; claims: number; contradictions: number; overdue: number };

// A book made without the escalation curve has no target to drift from, so its arc term is dropped.
export type Terms = { arc: boolean };

// Energy of one chapter: arc drift, broken facts and overdue threads.
//   E_k = (t̂_k − T_k)² / 2σ²  +  λ·χ_k / c_k  +  μ·D_k / |Θ|
export function chapterEnergy(chapter: ChapterSignal, threads: number, w = ENERGY, terms: Terms = { arc: true }) {
  return {
    arc: terms.arc ? (chapter.tension - chapter.target) ** 2 / (2 * w.sigma ** 2) : 0,
    continuity: w.lambda * chapter.contradictions / Math.max(chapter.claims, 1),
    threads: w.mu * chapter.overdue / Math.max(threads, 1),
  };
}

// The Literature equation: 𝓛 = e^(−E), E = (1/N) Σ_k E_k. A flawless book scores 1.
export function literature(chapters: readonly ChapterSignal[], threads: number, w = ENERGY, terms: Terms = { arc: true }): Coherence {
  const n = Math.max(chapters.length, 1);
  const sum = { arc: 0, continuity: 0, threads: 0 };
  for (const chapter of chapters) {
    const e = chapterEnergy(chapter, threads, w, terms);
    sum.arc += e.arc;
    sum.continuity += e.continuity;
    sum.threads += e.threads;
  }
  const arc = sum.arc / n;
  const continuity = sum.continuity / n;
  const debt = sum.threads / n;
  const energy = arc + continuity + debt;
  return { arc, continuity, threads: debt, energy, index: Math.exp(-energy) };
}

export function normalize(value: string) {
  return value.trim().toLowerCase();
}
