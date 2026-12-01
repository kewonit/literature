'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { AUDIENCES, DEFAULT_CONTROL, DEFAULT_FORMULAS, ENDINGS, GENRES, LIMITS, PAGES, POVS, STRICTNESS, TENSES } from '@/lib/book/settings';
import { createBook } from '@/lib/credits';
import { requireUser } from '@/lib/session';

const Settings = z.object({
  pages: z.number().int().min(PAGES.min).max(PAGES.max).catch(60),
  cover: z.enum(['type', 'image']),
  // A choice that is no longer offered falls back to the default instead of failing the form.
  story: z.object({
    genre: z.enum(GENRES).optional().catch(undefined),
    ending: z.enum(ENDINGS).optional().catch(undefined),
    audience: z.enum(AUDIENCES).optional().catch(undefined),
    pov: z.enum(POVS).optional().catch(undefined),
    tense: z.enum(TENSES).optional().catch(undefined),
  }).catch({}),
  formulas: z.object({
    literature: z.object({ on: z.boolean().catch(true), strictness: z.enum(STRICTNESS).catch('Normal') }),
    escalation: z.object({ on: z.boolean().catch(true), climax: z.number().min(LIMITS.climax[0]).max(LIMITS.climax[1]).catch(DEFAULT_FORMULAS.escalation.climax), waves: z.number().int().min(LIMITS.waves[0]).max(LIMITS.waves[1]).catch(DEFAULT_FORMULAS.escalation.waves) }),
    threads: z.object({ on: z.boolean().catch(true), count: z.number().int().min(LIMITS.threads[0]).max(LIMITS.threads[1]).optional().catch(undefined) }),
  }).catch(DEFAULT_FORMULAS),
  control: z.object({
    feedback: z.boolean().catch(true),
    drafts: z.number().int().min(LIMITS.drafts[0]).max(LIMITS.drafts[1]).catch(1),
  }).catch(DEFAULT_CONTROL),
});

const json = z.string().transform((text, context) => {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    context.addIssue({ code: 'custom', message: 'Invalid settings' });
    return z.NEVER;
  }
});

const NewBook = z.object({ prompt: z.string().trim().min(3).max(4000), settings: json.pipe(Settings) });

export type GenerateState = { error: 'prompt' | 'invalid' } | { error: 'credits'; cost: number; balance: number } | null;

export async function generate(_: unknown, form: FormData): Promise<GenerateState> {
  const user = await requireUser();
  const parsed = NewBook.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues.some(issue => issue.path[0] === 'prompt') ? 'prompt' : 'invalid' };
  const result = createBook(user.id, parsed.data.prompt, parsed.data.settings);
  if ('error' in result) return result;
  // The header shows the balance, so refresh the layout before leaving the form.
  revalidatePath('/', 'layout');
  redirect(`/b/${result.id}`);
}
