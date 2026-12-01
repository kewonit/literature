import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { eq } from 'drizzle-orm';

import { db } from '@/lib/db';
import { books, chapters, jobs } from '@/lib/db/schema';
import { createJob } from '@/lib/jobs';
import { chapterTargets } from '@/lib/math/escalation';
import { SAMPLES, type Sample } from '../samples';

// Seeds the hand-written sample books with no API calls. Tension stays
// unmeasured until `pnpm rescore <id>` runs the extractor. `--force` replaces
// existing samples; `--only=<dir>` replaces just one. A new sample has no owner
// until the admin logs in, which claims every book without one.
const only = process.argv.find(arg => arg.startsWith('--only='))?.slice('--only='.length);
const force = process.argv.includes('--force') || Boolean(only);

function seed(sample: Sample) {
  const existing = db.select().from(jobs).where(eq(jobs.prompt, sample.prompt)).get();
  if (existing && !force) {
    console.log(`${sample.bible.title}: already seeded at /b/${existing.id}`);
    return;
  }
  if (existing) db.delete(jobs).where(eq(jobs.id, existing.id)).run();

  const dir = path.join(process.cwd(), 'samples', sample.dir);
  const targets = chapterTargets(sample.beats.length);
  const id = createJob(sample.prompt, { pages: sample.pages, cover: 'type' }, existing?.ownerId);
  db.transaction(tx => {
    tx.update(jobs).set({ status: 'done', progress: 1, title: sample.bible.title }).where(eq(jobs.id, id)).run();
    tx.update(books).set({
      chapters: sample.beats.length,
      bible: sample.bible,
      beats: sample.beats.map((beat, i) => ({ ...beat, target: targets[i] })),
      threads: sample.threads,
    }).where(eq(books.id, id)).run();
    for (const [i, beat] of sample.beats.entries()) {
      const file = path.join(dir, `${String(beat.index).padStart(2, '0')}.md`);
      if (!existsSync(file)) throw new Error(`Missing ${file}`);
      tx.insert(chapters).values({
        bookId: id,
        index: beat.index,
        title: beat.title,
        text: readFileSync(file, 'utf8').trim(),
        summary: beat.summary,
        entities: [...beat.characters, beat.location, ...beat.threads],
        target: targets[i],
        tension: targets[i],
        claims: 0,
        contradictions: 0,
        closed: sample.threads.filter(thread => thread.closes === beat.index).map(thread => thread.key),
      }).run();
    }
  });
  console.log(`${sample.bible.title}: seeded /b/${id}`);
}

for (const sample of SAMPLES) if (!only || sample.dir === only) seed(sample);
