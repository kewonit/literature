import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

import { bookCoherence } from '@/lib/book/metrics';
import { settingsOf } from '@/lib/book/settings';
import { factsAbout, getBook, listChapters, saveBook, saveChapter } from '@/lib/book/store';
import { extract, findContradictions } from '@/lib/book/write';
import { getJob } from '@/lib/jobs';

// Measures an existing book with the same extractor and continuity check the
// writer uses, without rewriting any prose. Usage: pnpm rescore <bookId>
if (existsSync('.env')) Object.assign(process.env, parseEnv(readFileSync('.env', 'utf8')));
const id = process.argv[2];
const book = id ? getBook(id) : undefined;
if (!id || !book?.bible || !book.beats || !book.threads) {
  console.error('Usage: pnpm rescore <bookId> (book must be planned)');
  process.exit(1);
}
const budget = { jobId: id, capUsd: Number(process.env.BOOK_MAX_USD || 0.5) };
const settings = settingsOf(getJob(id)?.options ?? {});
const planned = { id, bible: book.bible, beats: book.beats, threads: book.threads, settings };
const keys = new Set(book.threads.map(thread => thread.key));

for (const chapter of listChapters(id)) {
  const beat = book.beats[chapter.index - 1];
  const ledger = factsAbout(id, [...beat.characters, beat.location]).filter(fact => fact.chapter < chapter.index);
  const contradictions = settings.formulas.literature.on && ledger.length ? await findContradictions(budget, book.bible, ledger, chapter.text) : [];
  const facts = await extract(budget, planned, chapter.index, chapter.text);
  saveChapter({
    ...chapter,
    summary: facts.summary,
    entities: [...new Set([...facts.entities, ...beat.characters, beat.location, ...beat.threads])],
    tension: facts.tension,
    claims: facts.facts.length,
    contradictions: contradictions.length,
    closed: facts.closed.filter(key => keys.has(key)),
  }, facts.facts);
  console.log(`chapter ${chapter.index}: tension ${facts.tension}, ${facts.facts.length} facts, ${contradictions.length} contradictions`);
}
const metrics = bookCoherence(book.threads, listChapters(id), settings.formulas);
saveBook(id, { metrics });
console.log(`𝓛 = ${metrics.index.toFixed(3)} (E = ${metrics.energy.toFixed(3)})`);
