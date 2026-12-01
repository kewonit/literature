import type { Bible, Beat } from './schema';

// What the writing view puts on the page while a book is generated: the newest
// real material the worker has saved, from the idea to the latest chapter.

export type FeedStage = 'idea' | 'bible' | 'outline' | 'chapter';
export type Feed = { version: string; stage: FeedStage; chapter: number; chapters: number; heading: string; paragraphs: string[] };

export const FEED_LIMITS = { paragraphs: 14, chars: 600 };

const sentence = (text: string) => (/[.!?…]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`);

// Keep each paragraph short and free of Markdown marks, cut at a word.
function clip(text: string) {
  const plain = text.replace(/[*_]/g, '').replace(/\s+/g, ' ').trim();
  if (plain.length <= FEED_LIMITS.chars) return plain;
  const cut = plain.lastIndexOf(' ', FEED_LIMITS.chars);
  return `${plain.slice(0, cut > 0 ? cut : FEED_LIMITS.chars)}…`;
}

const tidy = (paragraphs: string[]) => paragraphs.map(clip).filter(Boolean).slice(0, FEED_LIMITS.paragraphs);

export function feedOf({ prompt, bible, beats, last, total }: {
  prompt: string;
  bible?: Bible | null;
  beats?: Beat[] | null;
  last?: { index: number; title: string; text: string } | null;
  total: number;
}): Feed {
  if (last) {
    return { version: `ch${last.index}`, stage: 'chapter', chapter: last.index, chapters: total, heading: last.title, paragraphs: tidy(last.text.split(/\n{2,}/)) };
  }
  if (beats?.length) {
    return { version: 'outline', stage: 'outline', chapter: 0, chapters: total, heading: bible?.title ?? 'Outline', paragraphs: tidy(beats.map(beat => `Chapter ${beat.index}. ${beat.title}. ${beat.summary}`)) };
  }
  if (bible) {
    const cast = bible.characters.map(character => `${sentence(character.name)} ${sentence(character.role)} ${sentence(character.want)}`);
    return { version: 'bible', stage: 'bible', chapter: 0, chapters: total, heading: bible.title, paragraphs: tidy([bible.logline, bible.setting, ...cast]) };
  }
  return { version: 'idea', stage: 'idea', chapter: 0, chapters: total, heading: 'The idea', paragraphs: tidy([prompt]) };
}
