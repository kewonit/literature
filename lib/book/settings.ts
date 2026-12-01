import type { JobOptions } from '@/lib/db/schema';
import { ENERGY } from '@/lib/math/coherence';
import { ESCALATION, type Escalation } from '@/lib/math/escalation';

// Everything a reader can choose on /new for a book. Unset story fields leave
// the choice to the planner; the formulas default to how every book was made before.

export const GENRES = ['Literary', 'Mystery', 'Thriller', 'Romance', 'Adventure', 'Sci-fi', 'Fantasy', 'Horror', 'Comedy'] as const;
export const ENDINGS = ['Resolved', 'Bittersweet', 'Open', 'Twist'] as const;
export const AUDIENCES = ['Children'] as const;
export const POVS = ['First', 'Third'] as const;
export const TENSES = ['Past', 'Present'] as const;
export const STRICTNESS = ['Loose', 'Normal', 'Strict'] as const;

export type Story = {
  genre?: (typeof GENRES)[number];
  ending?: (typeof ENDINGS)[number];
  audience?: (typeof AUDIENCES)[number];
  pov?: (typeof POVS)[number];
  tense?: (typeof TENSES)[number];
};

export type Strictness = (typeof STRICTNESS)[number];

// How each choice reads in the planner and writer prompts.
export const ENDING_BRIEF: Record<NonNullable<Story['ending']>, string> = {
  Resolved: 'a resolved ending: the central conflict ends and the main questions get answers',
  Bittersweet: 'a bittersweet ending: the main character wins something important and loses something important',
  Open: 'an open ending: the central conflict ends, but one question stays with the reader',
  Twist: 'a twist ending: a fair reveal, planted earlier, turns the story in the last chapters',
};

export const AUDIENCE_BRIEF: Record<NonNullable<Story['audience']>, string> = {
  Children: 'readers aged 8 to 12, with simple words, plenty of action and no graphic violence or explicit content',
};

export function storyBrief(story: Story) {
  return [
    story.genre && `Genre: ${story.genre.toLowerCase()}.`,
    story.audience && `Audience: ${AUDIENCE_BRIEF[story.audience]}.`,
    story.pov && `Point of view: ${story.pov.toLowerCase()} person.`,
    story.tense && `Tense: ${story.tense.toLowerCase()}.`,
    story.ending && `Ending: ${ENDING_BRIEF[story.ending]}.`,
  ].filter((line): line is string => Boolean(line));
}

export type Formulas = {
  literature: { on: boolean; strictness: Strictness };
  escalation: { on: boolean; climax: number; waves: number };
  threads: { on: boolean; count?: number };
};

// Closed-loop control: steer each chapter by the error measured on the last one,
// and write several drafts of a chapter to keep the one with the lowest energy.
export type Control = { feedback: boolean; drafts: number };

export const DEFAULT_CONTROL: Control = { feedback: true, drafts: 1 };

export const DEFAULT_FORMULAS: Formulas = {
  literature: { on: true, strictness: 'Normal' },
  escalation: { on: true, climax: ESCALATION.climax, waves: ESCALATION.beats },
  threads: { on: true },
};

export const PAGES = { min: 5, max: 200, step: 5 };

// About 275 words per printed page. Long books get chapters of about 1,200
// words; a short one keeps at least three, each shorter.
const WORDS_PER_PAGE = 275;

export function chapterCount(pages: number) {
  return Math.max(3, Math.round(pages * WORDS_PER_PAGE / 1200));
}

export function chapterWords(pages: number) {
  return Math.round(pages * WORDS_PER_PAGE / chapterCount(pages) / 50) * 50;
}

// Continuity rounds per chapter (check, repair, check again…) and the arc tolerance σ.
export const STRICT: Record<Strictness, { rounds: number; sigma: number }> = {
  Loose: { rounds: 1, sigma: 0.25 },
  Normal: { rounds: 2, sigma: ENERGY.sigma },
  Strict: { rounds: 3, sigma: 0.1 },
};

export const LIMITS = { climax: [0.7, 0.95], waves: [1, 5], threads: [2, 8], drafts: [1, 4] } as const;

export type BookSettings = { pages: number; cover: 'type' | 'image'; story: Story; formulas: Formulas; control: Control };

// Stored options may predate any of these fields; fill them in so old jobs and the samples behave as before.
export function settingsOf(options: JobOptions): BookSettings {
  const formulas = options.formulas ?? {};
  return {
    pages: options.pages ?? 50,
    cover: options.cover ?? 'type',
    story: options.story ?? {},
    formulas: {
      literature: { ...DEFAULT_FORMULAS.literature, ...formulas.literature },
      escalation: { ...DEFAULT_FORMULAS.escalation, ...formulas.escalation },
      threads: { ...DEFAULT_FORMULAS.threads, ...formulas.threads },
    },
    control: { ...DEFAULT_CONTROL, ...options.control },
  };
}

export function escalationOf(formulas: Formulas): Escalation {
  return { ...ESCALATION, climax: formulas.escalation.climax, beats: formulas.escalation.waves };
}

// The planner's default thread count for a book of this length.
export function threadCount(chapters: number) {
  return Math.min(LIMITS.threads[1], Math.max(chapters < 6 ? LIMITS.threads[0] : 3, Math.round(chapters / 3)));
}

export function threadsWanted(formulas: Formulas, chapters: number) {
  return formulas.threads.on ? formulas.threads.count ?? threadCount(chapters) : 0;
}

export function sigmaOf(formulas: Formulas) {
  return STRICT[formulas.literature.strictness].sigma;
}
