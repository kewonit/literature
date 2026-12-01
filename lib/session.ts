import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';

import { createSession, readSession, SESSION_COOKIE, SESSION_MAX_AGE } from '@/lib/auth';
import { getUser } from '@/lib/users';

// The signed cookie names a user; the database decides whether that user still exists.
export const currentUser = cache(async () => {
  const session = readSession((await cookies()).get(SESSION_COOKIE)?.value);
  return session ? getUser(session.userId) : undefined;
});

export async function requireUser() {
  const user = await currentUser();
  if (!user) redirect('/login');
  return user;
}

export async function startSession(userId: string) {
  (await cookies()).set(SESSION_COOKIE, createSession(userId), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_MAX_AGE,
    path: '/',
  });
}

export async function endSession() {
  (await cookies()).delete(SESSION_COOKIE);
}
