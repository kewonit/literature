import { and, eq } from 'drizzle-orm';

import { db } from '@/lib/db';
import { bookShares, type Job, type Role } from '@/lib/db/schema';
import { getJob } from '@/lib/jobs';

export type Viewer = { id: string; role: Role };

// The owner and admins may change a book: retry, share and revoke.
export function canManage(viewer: Viewer, job: Pick<Job, 'ownerId'>) {
  return viewer.role === 'admin' || job.ownerId === viewer.id;
}

// Readers are the managers plus anyone the book was shared with directly.
export function canRead(viewer: Viewer, job: Pick<Job, 'id' | 'ownerId'>) {
  if (canManage(viewer, job)) return true;
  return Boolean(db.select({ userId: bookShares.userId }).from(bookShares)
    .where(and(eq(bookShares.bookId, job.id), eq(bookShares.userId, viewer.id))).get());
}

// Both return undefined for a book the viewer may not touch, the same as for a
// book that does not exist, so a route can answer 404 without leaking either.
export function readableJob(viewer: Viewer | undefined, id: string) {
  if (!viewer) return undefined;
  const job = getJob(id);
  return job && canRead(viewer, job) ? job : undefined;
}

export function manageableJob(viewer: Viewer | undefined, id: string) {
  if (!viewer) return undefined;
  const job = getJob(id);
  return job && canManage(viewer, job) ? job : undefined;
}
