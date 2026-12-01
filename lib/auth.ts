import { createHmac, timingSafeEqual } from 'node:crypto';

// A signed cookie `${userId}.${expires}.${signature}`. The proxy checks only the
// signature; server code loads the user, so a deleted account counts as logged out.
export const SESSION_COOKIE = 'literature_session';
export const SESSION_MAX_AGE = 60 * 60 * 24 * 14;

function secret() {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 16) throw new Error('SESSION_SECRET must be at least 16 characters');
  return value;
}

function sign(payload: string) {
  return createHmac('sha256', secret()).update(payload).digest('base64url');
}

export function createSession(userId: string, now = Date.now()) {
  if (!/^[\w-]+$/.test(userId)) throw new Error('A user id must be base64url');
  const payload = `${userId}.${now + SESSION_MAX_AGE * 1000}`;
  return `${payload}.${sign(payload)}`;
}

export function readSession(token: string | undefined, now = Date.now()) {
  const parts = token?.split('.') ?? [];
  if (parts.length !== 3) return null;
  const [userId, expires, signature] = parts;
  if (!userId || !/^\d+$/.test(expires) || Number(expires) < now) return null;
  const given = Buffer.from(signature);
  const expected = Buffer.from(sign(`${userId}.${expires}`));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return { userId, expires: Number(expires) };
}
