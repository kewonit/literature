import { z } from 'zod';

export const CharacterSchema = z.object({
  name: z.string().min(1),
  role: z.string(),
  want: z.string(),
  flaw: z.string(),
  voice: z.string(),
  look: z.string(),
});

export const BibleSchema = z.object({
  title: z.string().min(1),
  logline: z.string(),
  genre: z.string(),
  pov: z.string(),
  tense: z.enum(['past', 'present']),
  setting: z.string(),
  style: z.string(),
  rules: z.array(z.string()).max(8),
  cover: z.string().default(''),
  characters: z.array(CharacterSchema).min(2).max(8),
});

export const ThreadSchema = z.object({
  key: z.string().regex(/^[a-z0-9-]+$/),
  label: z.string(),
  opens: z.number().int(),
  closes: z.number().int(),
});

export const BeatSchema = z.object({
  index: z.number().int(),
  title: z.string().min(1),
  summary: z.string(),
  goal: z.string(),
  conflict: z.string(),
  outcome: z.string(),
  location: z.string(),
  characters: z.array(z.string()).min(1),
  threads: z.array(z.string()),
});

export const OutlineSchema = z.object({
  threads: z.array(ThreadSchema),
  beats: z.array(BeatSchema),
});

export type Bible = z.infer<typeof BibleSchema>;
export type Thread = z.infer<typeof ThreadSchema>;
export type Beat = z.infer<typeof BeatSchema> & { target: number };
export type Outline = z.infer<typeof OutlineSchema>;

// Mean energy per chapter for each term, their sum E, and the Literature score 𝓛 = e^(−E).
export type Coherence = { arc: number; continuity: number; threads: number; energy: number; index: number };
