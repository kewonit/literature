import { z } from 'zod';

import type { Control } from '@/lib/book/settings';
import type { DraftReport } from '@/lib/book/write';

// What the closed-loop experiment runs, shared by the runner and the paper's data script.
export const ALL_PROMPTS = [
  'A night ferry captain finds a passenger who has no ticket and no reflection.',
  'Two rival bakers in a mountain village must cook for a wedding that will decide who keeps the only oven.',
  'A retired astronaut agrees to help a stubborn twelve-year-old build a radio telescope in a barn.',
  'An archivist in a flooded city discovers that the tide tables have been forged for years.',
  'A chess hustler in a rainy port city plays a stranger for the deed to a lighthouse.',
  'A young beekeeper suspects that the bees are leaving messages in the comb.',
  'A translator on a long train journey sees that the letters she translates describe the next station before it arrives.',
  'A small-town radio host takes calls from a listener who says she is calling from next week.',
];
export const PROMPTS = ALL_PROMPTS.slice(0, Number(process.env.EXPERIMENT_PROMPTS || ALL_PROMPTS.length));

export const CONDITIONS: { key: string; label: string; control: Control }[] = [
  { key: 'open', label: 'Open loop', control: { feedback: false, drafts: 1 } },
  { key: 'feedback', label: 'Feedback', control: { feedback: true, drafts: 1 } },
  { key: 'best2', label: 'Feedback + best of 2', control: { feedback: true, drafts: 2 } },
  { key: 'best3', label: 'Feedback + best of 3', control: { feedback: true, drafts: 3 } },
];

export const JudgeSchema = z.object({
  tension: z.array(z.coerce.number().min(0).max(1)),
  contradictions: z.array(z.object({ first: z.string(), second: z.string(), why: z.string() })),
  threads: z.array(z.object({ key: z.string(), setUp: z.boolean(), paidOff: z.boolean() })),
});

export type Judge = z.infer<typeof JudgeSchema>;
export type Result = {
  prompt: number;
  condition: string;
  jobId: string;
  costUsd: number;
  seconds: number;
  chapters: { index: number; target: number; tension: number; claims: number; contradictions: number; words: number }[];
  drafts: DraftReport[];
  internal: { index: number; arc: number; continuity: number; threads: number; energy: number };
  text: { words: number; sentenceWords: number; steIssues: number };
  judge: Judge & { costUsd: number };
};
