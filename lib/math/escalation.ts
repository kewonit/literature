// The escalation curve T(τ): tension climbs in m waves of rising action, each
// wave releasing a little less than the last, peaks at the climax φ and then
// decays toward the resolution floor ρ.
//
//   T(τ) = h + (1 − h) · u^a · (1 − r(1 − u) · sin²(π m u)),   u = τ/φ,  τ ≤ φ
//   T(τ) = ρ + (1 − ρ) · e^(−(τ − φ)/δ),                               τ > φ

export type Escalation = {
  climax: number; // φ
  beats: number; // m
  hook: number; // h
  power: number; // a
  release: number; // r
  rest: number; // ρ
  decay: number; // δ
};

export const ESCALATION: Escalation = { climax: 0.86, beats: 3, hook: 0.15, power: 1.2, release: 0.9, rest: 0.22, decay: 0.06 };

export function escalation(tau: number, p: Escalation = ESCALATION) {
  const t = Math.min(1, Math.max(0, tau));
  if (t <= p.climax) {
    const u = t / p.climax;
    const wave = 1 - p.release * (1 - u) * Math.sin(Math.PI * p.beats * u) ** 2;
    return p.hook + (1 - p.hook) * u ** p.power * wave;
  }
  return p.rest + (1 - p.rest) * Math.exp(-(t - p.climax) / p.decay);
}

// Chapter k of N sits at τ = k/N, so the last chapter is the resolution.
export function chapterTargets(chapters: number, p: Escalation = ESCALATION) {
  return Array.from({ length: chapters }, (_, i) => Math.round(escalation((i + 1) / chapters, p) * 100) / 100);
}

export function climaxChapter(chapters: number, p: Escalation = ESCALATION) {
  const targets = chapterTargets(chapters, p);
  return targets.indexOf(Math.max(...targets)) + 1;
}
