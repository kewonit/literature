import type { Job } from '@/lib/db/schema';
import { updateJob } from '@/lib/jobs';
import { makeCover } from './cover';
import { bookCoherence } from './metrics';
import { planBible, planOutline } from './plan';
import { chapterWords, settingsOf } from './settings';
import { getBook, listChapters, saveBook } from './store';
import { writeChapter } from './write';

// Resumable: every stage is saved, so a restarted worker picks up where it stopped.
export async function runBook(job: Job) {
  const settings = settingsOf(job.options);
  // The cap is per 100 pages, so a long book is not cut off halfway.
  const budget = { jobId: job.id, capUsd: Number(process.env.BOOK_MAX_USD || 0.5) * Math.max(1, settings.pages / 100) };
  const book = getBook(job.id);
  if (!book) throw new Error('Book record is missing');
  const n = book.chapters;

  let { bible, beats, threads } = book;
  if (!bible) {
    updateJob(job.id, { step: 'Plan', progress: 0.01 });
    bible = await planBible(budget, job.prompt, n, settings.story, chapterWords(settings.pages));
    saveBook(job.id, { bible });
    updateJob(job.id, { title: bible.title });
  }
  // A cover image is optional and cheap; if it fails the typeset cover stands in.
  if (job.options.cover === 'image' && !book.cover) {
    updateJob(job.id, { step: 'Cover', progress: 0.02 });
    await makeCover(budget, job.id, bible).catch(error => console.error(`[worker] cover ${job.id}:`, error instanceof Error ? error.message : error));
  }
  if (!beats || !threads) {
    updateJob(job.id, { step: 'Outline', progress: 0.03 });
    ({ beats, threads } = await planOutline(budget, bible, n, settings));
    saveBook(job.id, { beats, threads });
  }

  const done = listChapters(job.id);
  for (let k = done.length + 1; k <= n; k++) {
    updateJob(job.id, { step: `Chapter ${k} of ${n}`, progress: 0.05 + 0.95 * (k - 1) / n });
    done.push(await writeChapter(budget, { id: job.id, bible, beats, threads, settings }, k, done));
  }
  if (settings.formulas.literature.on) saveBook(job.id, { metrics: bookCoherence(threads, done, settings.formulas) });
}
