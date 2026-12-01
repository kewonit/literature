'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';

import { allowSignup, tooManyMessage } from '@/lib/ratelimit';
import { startSession } from '@/lib/session';
import { clientIp, safeNext } from '@/lib/url';
import { createUser, normalizeEmail } from '@/lib/users';

const Signup = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(80, 'Use a shorter name'),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a valid email')),
  password: z.string().min(8, 'Use a password of at least 8 characters').max(200, 'Use a password of at most 200 characters'),
  confirm: z.string(),
}).refine(input => input.password === input.confirm, { message: 'The passwords do not match', path: ['confirm'] });

const TAKEN = 'An account with this email already exists';

export async function signup(_: unknown, form: FormData) {
  const field = (name: string) => String(form.get(name) ?? '');
  const values = { name: field('name'), email: field('email') };
  const parsed = Signup.safeParse({ ...values, password: field('password'), confirm: field('confirm') });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the form', ...values };
  const verdict = allowSignup(await clientIp());
  if (!verdict.allowed) return { error: tooManyMessage(verdict), ...values };
  // The admin account only comes from ADMIN_EMAIL and ADMIN_PASSWORD; a sign-up
  // could otherwise hold a session on an account that later becomes the admin.
  const admin = process.env.ADMIN_EMAIL && normalizeEmail(process.env.ADMIN_EMAIL) === parsed.data.email;
  const user = admin ? undefined : await createUser(parsed.data);
  if (!user) return { error: TAKEN, ...values };
  await startSession(user.id);
  redirect(safeNext(form.get('next')));
}
