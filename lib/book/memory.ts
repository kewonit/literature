import type { Chapter } from '@/lib/db/schema';
import { jaccard, MEMORY, memoryWeight, PRESSURE, threadPressure } from '@/lib/math/coherence';
import type { Beat, Thread } from './schema';

export function focusOf(beat: Beat) {
  return [...beat.characters, beat.location, ...beat.threads];
}

// Pick the earlier chapters worth a full summary by w(k, j), then restore reading order.
export function selectMemory(k: number, beat: Beat, done: readonly Chapter[], keep = MEMORY.keep) {
  const focus = focusOf(beat);
  return done
    .filter(chapter => chapter.index < k)
    .map(chapter => ({ chapter, weight: memoryWeight(k, chapter.index, jaccard(focus, chapter.entities)) }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, keep)
    .sort((a, b) => a.chapter.index - b.chapter.index);
}

export function threadDirectives(k: number, threads: readonly Thread[], closed: ReadonlySet<string>) {
  const lines: string[] = [];
  for (const thread of threads) {
    if (closed.has(thread.key)) continue;
    const name = `"${thread.label}" (${thread.key})`;
    if (thread.closes < k) lines.push(`Overdue: pay off ${name} in this chapter.`);
    else if (thread.closes === k) lines.push(`Pay off ${name} in this chapter.`);
    else if (thread.opens === k) lines.push(`Plant ${name}. It pays off in chapter ${thread.closes}.`);
    else if (thread.opens < k) {
      const pressure = threadPressure(thread, k);
      if (pressure >= PRESSURE.threshold) lines.push(`Advance ${name}; pressure ${pressure.toFixed(2)}, pays off in chapter ${thread.closes}.`);
    }
  }
  return lines;
}

// The closing passage of a chapter, cut at a paragraph boundary.
export function tail(text: string, words = 350) {
  const paragraphs = text.split(/\n{2,}/);
  const kept: string[] = [];
  let count = 0;
  for (let i = paragraphs.length - 1; i >= 0 && count < words; i--) {
    kept.unshift(paragraphs[i]);
    count += paragraphs[i].split(/\s+/).length;
  }
  return kept.join('\n\n');
}
