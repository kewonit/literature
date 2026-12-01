'use server';

import { revalidatePath } from 'next/cache';

import { manageableJob } from '@/lib/access';
import { requireUser } from '@/lib/session';
import { createShareLink, revokeShareLink, shareWithEmail, unshare } from '@/lib/shares';

// Sharing is for finished books, by their owner or an admin.
async function managed(bookId: string) {
  const user = await requireUser();
  const job = manageableJob(user, bookId);
  return job?.status === 'done' ? { user, job } : undefined;
}

export async function createLink(bookId: string) {
  const found = await managed(bookId);
  if (!found) return;
  createShareLink(bookId, found.user.id);
  revalidatePath(`/b/${bookId}`);
}

export async function revokeLink(bookId: string, token: string) {
  if (!await managed(bookId)) return;
  revokeShareLink(bookId, token);
  revalidatePath(`/b/${bookId}`);
}

const MESSAGES = {
  'no-account': 'No account uses this email. Ask them to sign up first.',
  owner: 'That account owns this book.',
  already: 'The book is already shared with that account.',
} as const;

// The book id travels in the form rather than through .bind: a bound action in
// useActionState loops in React's server render when the form posts before hydration.
export async function shareWithUser(_: unknown, form: FormData) {
  const bookId = String(form.get('bookId') ?? '');
  const found = await managed(bookId);
  if (!found) return { error: 'This book cannot be shared.' };
  const email = String(form.get('email') ?? '').trim();
  if (!email) return { error: 'Enter an email.' };
  const result = shareWithEmail(found.job, email, found.user.id);
  if (result !== 'shared') return { error: MESSAGES[result] };
  revalidatePath(`/b/${bookId}`);
  return { message: `Shared with ${email.toLowerCase()}.` };
}

export async function removeShare(bookId: string, userId: string) {
  if (!await managed(bookId)) return;
  unshare(bookId, userId);
  revalidatePath(`/b/${bookId}`);
}
