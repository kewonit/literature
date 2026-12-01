// Pure helpers for rewording a Typst paper without disturbing what must stay exact.
// Citations, math, labels, code and numbers become ⟦n⟧ placeholders before a paragraph
// is sent to a model, and a rewrite is accepted only if every placeholder comes back once.

// In order of priority: earlier alternatives win where they overlap.
const PROTECT = [
  /\$[^$]+\$/g, // math
  /#[A-Za-z_][\w.-]*(?:\((?:[^()]|\([^()]*\))*\))?(?:\[[^\]]*\])?/g, // Typst code and values
  /@[\w:-]+/g, // citations and references
  /<[\w:-]+>/g, // labels
  /`[^`]*`/g, // inline code
  /\d+(?:[.,]\d+)*%?/g, // numbers
];

// One pass over all patterns at once, so a placeholder's own digits are never matched again.
const ANY = new RegExp(PROTECT.map(pattern => pattern.source).join('|'), 'g');

export function mask(text: string) {
  const kept: string[] = [];
  const masked = text.replace(ANY, match => `⟦${kept.push(match) - 1}⟧`);
  return { masked, kept };
}

export const unmask = (text: string, kept: readonly string[]) => text.replace(/⟦(\d+)⟧/g, (_, i) => kept[Number(i)] ?? '');

// Paragraphs of running prose only: headings, lists, figures, tables and code stay as written.
export const isProse = (block: string) => /^[A-Za-z(“"*]/.test(block.trim()) && !block.trim().startsWith('#');

export function accept(masked: string, rewritten: string, count: number) {
  for (let i = 0; i < count; i++) if (rewritten.split(`⟦${i}⟧`).length !== 2) return false;
  if ([...rewritten.matchAll(/⟦(\d+)⟧/g)].some(m => Number(m[1]) >= count)) return false;
  const ratio = rewritten.length / Math.max(masked.length, 1);
  return ratio > 0.7 && ratio < 1.45 && !/\n\s*\n/.test(rewritten.trim());
}
