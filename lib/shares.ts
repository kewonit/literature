import { randomBytes } from 'node:crypto';
import { and, asc, desc, eq, isNull } from 'drizzle-orm';

import { db } from '@/lib/db';
import { bookShares, jobs, shareLinks, users } from '@/lib/db/schema';
import { findUserByEmail } from '@/lib/users';

const TOKEN = /^[\w-]{22}$/;

export function createShareLink(bookId: string, createdBy: string) {
  const token = randomBytes(16).toString('base64url');
  db.insert(shareLinks).values({ token, bookId, createdBy }).run();
  return token;
}

export function listShareLinks(bookId: string) {
  return db.select({ token: shareLinks.token, createdAt: shareLinks.createdAt }).from(shareLinks)
    .where(and(eq(shareLinks.bookId, bookId), isNull(shareLinks.revokedAt)))
    .orderBy(asc(shareLinks.createdAt)).all();
}

export function revokeShareLink(bookId: string, token: string) {
  db.update(shareLinks).set({ revokedAt: new Date() })
    .where(and(eq(shareLinks.token, token), eq(shareLinks.bookId, bookId), isNull(shareLinks.revokedAt))).run();
}

// The finished book behind a live link, or undefined for an unknown or revoked token.
export function sharedJob(token: string) {
  if (!TOKEN.test(token)) return undefined;
  const row = db.select({ job: jobs }).from(shareLinks)
    .innerJoin(jobs, eq(jobs.id, shareLinks.bookId))
    .where(and(eq(shareLinks.token, token), isNull(shareLinks.revokedAt), eq(jobs.status, 'done'))).get();
  return row?.job;
}

export type ShareResult = 'shared' | 'no-account' | 'owner' | 'already';

export function shareWithEmail(book: { id: string; ownerId: string | null }, email: string, sharedBy: string): ShareResult {
  const user = findUserByEmail(email);
  if (!user) return 'no-account';
  if (user.id === book.ownerId) return 'owner';
  const { changes } = db.insert(bookShares).values({ bookId: book.id, userId: user.id, sharedBy }).onConflictDoNothing().run();
  return changes ? 'shared' : 'already';
}

export function unshare(bookId: string, userId: string) {
  db.delete(bookShares).where(and(eq(bookShares.bookId, bookId), eq(bookShares.userId, userId))).run();
}

export function listBookShares(bookId: string) {
  return db.select({ userId: users.id, name: users.name, email: users.email }).from(bookShares)
    .innerJoin(users, eq(users.id, bookShares.userId))
    .where(eq(bookShares.bookId, bookId))
    .orderBy(asc(bookShares.createdAt)).all();
}

export function listSharedWith(userId: string) {
  return db.select({ job: jobs }).from(bookShares)
    .innerJoin(jobs, eq(jobs.id, bookShares.bookId))
    .where(eq(bookShares.userId, userId))
    .orderBy(desc(bookShares.createdAt)).all()
    .map(row => row.job);
}
