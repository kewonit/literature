import { randomBytes } from 'node:crypto';
import { and, desc, eq, sql } from 'drizzle-orm';

import { chapterCount } from '@/lib/book/settings';
import { db } from '@/lib/db';
import { books, jobs, type Job, type JobOptions } from '@/lib/db/schema';

// The database or an open transaction, so a caller can queue a book atomically with other writes.
export type Writer = Pick<typeof db, 'insert' | 'update' | 'select' | 'delete'>;

export function insertJob(tx: Writer, prompt: string, options: JobOptions, ownerId?: string | null) {
  const id = randomBytes(6).toString('base64url');
  tx.insert(jobs).values({ id, kind: 'book', prompt, options, ownerId: ownerId ?? null }).run();
  tx.insert(books).values({ id, chapters: chapterCount(options.pages ?? 50) }).run();
  return id;
}

export function createJob(prompt: string, options: JobOptions, ownerId?: string | null) {
  return db.transaction(tx => insertJob(tx, prompt, options, ownerId));
}

export function getJob(id: string) {
  return db.select().from(jobs).where(eq(jobs.id, id)).get();
}

export function listJobs(ownerId: string) {
  return db.select().from(jobs).where(eq(jobs.ownerId, ownerId)).orderBy(desc(jobs.createdAt)).all();
}

export function updateJob(id: string, patch: Partial<Pick<Job, 'title' | 'step' | 'progress'>>) {
  db.update(jobs).set(patch).where(eq(jobs.id, id)).run();
}

export function addCost(id: string, usd: number) {
  return db.update(jobs).set({ costUsd: sql`${jobs.costUsd} + ${usd}` }).where(eq(jobs.id, id)).returning({ costUsd: jobs.costUsd }).get()?.costUsd ?? 0;
}

export function claimNextJob() {
  return db.update(jobs)
    .set({ status: 'running', error: null })
    .where(eq(jobs.id, sql`(select id from jobs where status = 'queued' order by created_at limit 1)`))
    .returning()
    .get();
}

export function finishJob(id: string, error?: string) {
  db.update(jobs).set(error ? { status: 'failed', error } : { status: 'done', progress: 1, step: null }).where(eq(jobs.id, id)).run();
}

// Only a failed book goes back in the queue; a retry is free.
export function retryFailedJob(id: string) {
  db.update(jobs).set({ status: 'queued', error: null }).where(and(eq(jobs.id, id), eq(jobs.status, 'failed'))).run();
}

// A worker restart leaves jobs marked running; handlers resume from saved state.
export function requeueRunning() {
  db.update(jobs).set({ status: 'queued' }).where(eq(jobs.status, 'running')).run();
}
