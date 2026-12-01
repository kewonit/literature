import { and, desc, eq, gte, sql } from 'drizzle-orm';

import { db } from '@/lib/db';
import { creditLedger, jobs, users, type JobOptions } from '@/lib/db/schema';
import { insertJob } from '@/lib/jobs';
import { bookCredits } from '@/lib/price';

export type NewBook = { id: string } | { error: 'credits'; cost: number; balance: number };

// One transaction: check the balance, take the credits, write the ledger row and
// queue the book, so a book never exists unpaid and credits never go without a book.
// Admins are not charged.
export function createBook(userId: string, prompt: string, settings: JobOptions & { pages: number }): NewBook {
  const cost = bookCredits(settings.pages);
  return db.transaction(tx => {
    const user = tx.select({ credits: users.credits, role: users.role }).from(users).where(eq(users.id, userId)).get();
    if (!user) throw new Error('No such user');
    const free = user.role === 'admin';
    if (!free && user.credits < cost) return { error: 'credits' as const, cost, balance: user.credits };
    const id = insertJob(tx, prompt, settings, userId);
    if (!free) {
      const { changes } = tx.update(users).set({ credits: sql`${users.credits} - ${cost}` }).where(and(eq(users.id, userId), gte(users.credits, cost))).run();
      if (changes !== 1) throw new Error('The balance changed while the book was queued');
      tx.insert(creditLedger).values({ userId, delta: -cost, reason: 'book', ref: id }).run();
    }
    return { id };
  });
}

export function listLedger(userId: string, limit = 50) {
  return db.select({
    id: creditLedger.id,
    delta: creditLedger.delta,
    reason: creditLedger.reason,
    ref: creditLedger.ref,
    createdAt: creditLedger.createdAt,
    title: jobs.title,
  })
    .from(creditLedger)
    .leftJoin(jobs, and(eq(creditLedger.reason, 'book'), eq(jobs.id, creditLedger.ref)))
    .where(eq(creditLedger.userId, userId))
    .orderBy(desc(creditLedger.createdAt), desc(creditLedger.id))
    .limit(limit)
    .all();
}
