import { runBook } from '@/lib/book/run';
import type { Job, JobKind } from '@/lib/db/schema';

export const handlers: Record<JobKind, (job: Job) => Promise<void>> = {
  book: runBook,
};
