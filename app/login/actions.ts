'use server';

import { redirect } from 'next/navigation';

import { allowLogin, tooManyMessage } from '@/lib/ratelimit';
import { endSession, startSession } from '@/lib/session';
import { clientIp, safeNext } from '@/lib/url';
import { authenticate } from '@/lib/users';

export async function login(_: unknown, form: FormData) {
  const email = String(form.get('email') ?? '');
  const verdict = allowLogin(await clientIp(), email);
  if (!verdict.allowed) return { error: tooManyMessage(verdict), email };
  const user = await authenticate(email, String(form.get('password') ?? ''));
  if (!user) return { error: 'Wrong email or password', email };
  await startSession(user.id);
  redirect(safeNext(form.get('next')));
}

export async function logout() {
  await endSession();
  redirect('/');
}
