import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';

import { bookCoherence } from '@/lib/book/metrics';
import { planBible, planOutline } from '@/lib/book/plan';
import type { Beat, Bible, Thread } from '@/lib/book/schema';
import { chapterCount, DEFAULT_FORMULAS } from '@/lib/book/settings';
import { listChapters, saveBook } from '@/lib/book/store';
import { writeChapter, type DraftReport } from '@/lib/book/write';
import { DATA_DIR } from '@/lib/db';
import type { Chapter } from '@/lib/db/schema';
import { createJob, finishJob, getJob, updateJob } from '@/lib/jobs';
import { chatJson } from '@/lib/llm';
import { isPeak } from '@/lib/prices';
import { sentences, steCheck, wordCount } from '@/lib/ste';
import { CONDITIONS, JudgeSchema, PROMPTS, type Result } from './experiment-config';

// The closed-loop experiment. Each premise is planned once; the same plan is then
// written under every control condition, so conditions differ only in control.
// A separate judge, blind to the condition, scores every finished book.
// Run with: pnpm experiment   (books go to data/experiment, never to the app's worker)
if (existsSync('.env')) Object.assign(process.env, parseEnv(readFileSync('.env', 'utf8')));
if (!path.basename(DATA_DIR).startsWith('experiment')) throw new Error('Run through `pnpm experiment` so books stay out of the app database.');

// EXPERIMENT_PAGES and EXPERIMENT_PROMPTS shrink the run for a smoke test.
const PAGES = Number(process.env.EXPERIMENT_PAGES || 24);
const CAP_USD = Number(process.env.EXPERIMENT_MAX_USD || 6);
const CONCURRENCY = Number(process.env.EXPERIMENT_CONCURRENCY || 8);
const OUT = path.join(DATA_DIR, 'results.json');
const PLANS = path.join(DATA_DIR, 'plans.json');


type Plan = { prompt: number; jobId: string; bible: Bible; beats: Beat[]; threads: Thread[]; costUsd: number };

const read = <T>(file: string, fallback: T): T => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) as T : fallback);
const save = (file: string, value: unknown) => writeFileSync(file, JSON.stringify(value, null, 1));
const spent = (results: Result[], plans: Plan[]) => results.reduce((sum, r) => sum + r.costUsd + r.judge.costUsd, 0) + plans.reduce((sum, p) => sum + p.costUsd, 0);

async function pool<T>(items: T[], size: number, run: (item: T) => Promise<void>) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (next < items.length) await run(items[next++]);
  }));
}

async function plan(prompt: number): Promise<Plan> {
  const n = chapterCount(PAGES);
  const jobId = createJob(PROMPTS[prompt], { pages: PAGES, cover: 'type', story: {}, formulas: DEFAULT_FORMULAS });
  const budget = { jobId, capUsd: 1 };
  const bible = await planBible(budget, PROMPTS[prompt], n);
  const { beats, threads } = await planOutline(budget, bible, n, { story: {}, formulas: DEFAULT_FORMULAS });
  finishJob(jobId);
  return { prompt, jobId, bible, beats, threads, costUsd: getJob(jobId)!.costUsd };
}


// The judge reads the finished book with a different model tier and different
// wording from the writer's own extractor, and never sees the condition.
async function judge(jobId: string, bible: Bible, threads: Thread[], chapters: Chapter[]) {
  const budget = { jobId, capUsd: 1 };
  const before = getJob(jobId)!.costUsd;
  const verdict = await chatJson(budget, JudgeSchema, {
    tier: 'planner',
    maxTokens: 8000,
    system: 'You are a careful fiction editor who audits manuscripts. Reply with JSON only.',
    validate: value => [
      ...(value.tension.length !== chapters.length ? [`Give exactly ${chapters.length} tension ratings, one per chapter.`] : []),
      ...(value.threads.length !== threads.length ? [`Report on all ${threads.length} listed threads.`] : []),
    ],
    user: `Read this short novel and audit it.

Fixed details the author set before writing:
${bible.characters.map(character => `- ${character.name}: ${character.look}`).join('\n')}
${bible.rules.map(rule => `- ${rule}`).join('\n')}

Story promises the plan made (key: what the reader waits for):
${threads.map(thread => `- ${thread.key}: ${thread.label}`).join('\n')}

${chapters.map(chapter => `## Chapter ${chapter.index}: ${chapter.title}\n${chapter.text}`).join('\n\n')}

Return JSON:
{
  "tension": for each chapter in order, how tense it feels to a reader, from 0 (calm, nothing at stake) to 1 (peak crisis), judged only from the text,
  "contradictions": every pair of statements in the book that cannot both be true (names, physical details, objects, places, times, rules); { "first": short quote, "second": short quote, "why": one sentence }. Changes the story shows happening are not contradictions. Return an empty list if there are none,
  "threads": for each listed promise, { "key", "setUp": whether the text sets it up, "paidOff": whether the text clearly resolves it }
}`,
  });
  return { ...verdict, costUsd: getJob(jobId)!.costUsd - before };
}

function textStats(chapters: Chapter[]) {
  const all = chapters.map(chapter => chapter.text).join('\n\n');
  const list = all.split(/\n{2,}/).flatMap(paragraph => sentences(paragraph));
  const words = wordCount(all);
  return { words, sentenceWords: words / Math.max(list.length, 1), steIssues: steCheck(all).issues.filter(issue => ['length', 'dash', 'contraction', 'paragraph'].includes(issue.rule)).length };
}

async function write(planned: Plan, condition: (typeof CONDITIONS)[number]): Promise<Result> {
  const settings = { pages: PAGES, cover: 'type' as const, story: {}, formulas: DEFAULT_FORMULAS, control: condition.control };
  const jobId = createJob(PROMPTS[planned.prompt], settings);
  saveBook(jobId, { bible: planned.bible, beats: planned.beats, threads: planned.threads });
  updateJob(jobId, { title: planned.bible.title });
  const budget = { jobId, capUsd: 1 };
  const started = Date.now();
  const drafts: DraftReport[] = [];
  const done: Chapter[] = [];
  for (let k = 1; k <= planned.beats.length; k++) {
    done.push(await writeChapter(budget, { id: jobId, bible: planned.bible, beats: planned.beats, threads: planned.threads, settings }, k, done, report => drafts.push(report)));
  }
  const seconds = (Date.now() - started) / 1000;
  const metrics = bookCoherence(planned.threads, done, DEFAULT_FORMULAS);
  saveBook(jobId, { metrics });
  finishJob(jobId);
  const costUsd = getJob(jobId)!.costUsd;
  const chapters = listChapters(jobId);
  const verdict = await judge(jobId, planned.bible, planned.threads, chapters);
  return {
    prompt: planned.prompt,
    condition: condition.key,
    jobId,
    costUsd,
    seconds,
    chapters: chapters.map(chapter => ({ index: chapter.index, target: chapter.target, tension: chapter.tension, claims: chapter.claims, contradictions: chapter.contradictions, words: wordCount(chapter.text) })),
    drafts,
    internal: metrics,
    text: textStats(chapters),
    judge: verdict,
  };
}

mkdirSync(DATA_DIR, { recursive: true });
const plans = read<Plan[]>(PLANS, []);
const results = read<Result[]>(OUT, []);
console.log(`peak pricing now: ${isPeak()}; cap $${CAP_USD}; spent so far $${spent(results, plans).toFixed(3)}`);

await pool(PROMPTS.map((_, i) => i).filter(i => !plans.some(p => p.prompt === i)), CONCURRENCY, async i => {
  const made = await plan(i);
  plans.push(made);
  save(PLANS, plans);
  console.log(`planned ${i}: "${made.bible.title}" (${made.beats.length} chapters, ${made.threads.length} threads, $${made.costUsd.toFixed(4)})`);
});

// EXPERIMENT_ONLY=7:best3,0:open runs just those books.
const only = process.env.EXPERIMENT_ONLY?.split(',').map(pair => pair.trim());
const tasks = plans.flatMap(planned => CONDITIONS.map(condition => ({ planned, condition })))
  .filter(({ planned, condition }) => !results.some(r => r.prompt === planned.prompt && r.condition === condition.key))
  .filter(({ planned, condition }) => !only || only.includes(`${planned.prompt}:${condition.key}`));
await pool(tasks, CONCURRENCY, async ({ planned, condition }) => {
  if (spent(results, plans) > CAP_USD) return console.log(`skipped ${planned.prompt}/${condition.key}: cap reached`);
  try {
    const result = await write(planned, condition);
    results.push(result);
    save(OUT, results);
    console.log(`done ${planned.prompt}/${condition.key}: 𝓛 ${result.internal.index.toFixed(3)}, judge contradictions ${result.judge.contradictions.length}, $${result.costUsd.toFixed(4)} + judge $${result.judge.costUsd.toFixed(4)}, ${Math.round(result.seconds)} s; total $${spent(results, plans).toFixed(3)}`);
  } catch (error) {
    console.log(`failed ${planned.prompt}/${condition.key}: ${error instanceof Error ? error.message : error}`);
  }
});
console.log(`finished: ${results.length} books, total $${spent(results, plans).toFixed(3)}`);
