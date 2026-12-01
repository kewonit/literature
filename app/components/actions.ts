'use server';

import { revalidatePath } from 'next/cache';

import { manageableJob } from '@/lib/access';
import { retryFailedJob } from '@/lib/jobs';
import { requireUser } from '@/lib/session';

// Only the owner or an admin may retry, and a retry costs nothing.
export async function retryJob(id: string) {
  if (!manageableJob(await requireUser(), id)) return;
  retryFailedJob(id);
  revalidatePath('/', 'layout');
}
