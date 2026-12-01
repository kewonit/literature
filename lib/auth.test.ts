import assert from 'node:assert/strict';
import test from 'node:test';

process.env.SESSION_SECRET = 'a-test-secret-of-enough-length';
const { createSession, readSession, SESSION_MAX_AGE } = await import('./auth');

test('a session carries the user id until it expires', () => {
  const now = Date.now();
  const token = createSession('user_42-x', now);
  assert.equal(token.split('.').length, 3);
  assert.deepEqual(readSession(token, now), { userId: 'user_42-x', expires: now + SESSION_MAX_AGE * 1000 });
  assert.equal(readSession(token, now + SESSION_MAX_AGE * 1000 - 1)?.userId, 'user_42-x');
  assert.equal(readSession(token, now + SESSION_MAX_AGE * 1000 + 1), null);
});

test('a tampered session is refused', () => {
  const now = Date.now();
  const [userId, expires, signature] = createSession('alice', now).split('.');
  const other = createSession('bob', now).split('.')[2];
  assert.equal(readSession(`bob.${expires}.${signature}`, now), null, 'another user id');
  assert.equal(readSession(`${userId}.${Number(expires) + 1000}.${signature}`, now), null, 'a later expiry');
  assert.equal(readSession(`${userId}.${expires}.${other}`, now), null, 'another signature');
  assert.equal(readSession(`${userId}.${expires}.${signature.slice(0, -1)}`, now), null, 'a cut signature');
  assert.equal(readSession(`${userId}.${expires}`, now), null, 'no signature');
  assert.equal(readSession(`${userId}.${expires}.${signature}.extra`, now), null, 'an extra part');
  assert.equal(readSession(undefined, now), null);
  assert.equal(readSession('', now), null);
});

test('a session signed with another secret is refused', () => {
  const now = Date.now();
  const token = createSession('alice', now);
  process.env.SESSION_SECRET = 'a-different-secret-entirely';
  try {
    assert.equal(readSession(token, now), null);
  } finally {
    process.env.SESSION_SECRET = 'a-test-secret-of-enough-length';
  }
});

test('the old cookie without a user id no longer counts as a session', () => {
  assert.equal(readSession(`${Date.now() + 60_000}.c2lnbmF0dXJl`), null);
});
