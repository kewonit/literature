import assert from 'node:assert/strict';
import test from 'node:test';

import { allowLogin, allowSignup, attempt, LOGIN_LIMIT, resetRateLimits, SIGNUP_LIMIT, tooManyMessage } from './ratelimit';

test('attempts within the limit pass and the next one is refused until the window ends', () => {
  resetRateLimits();
  const limit = { attempts: 3, windowMs: 60_000 };
  const start = 1_000_000;
  for (let i = 0; i < 3; i++) assert.equal(attempt('k', limit, start).allowed, true);
  const refused = attempt('k', limit, start + 10_000);
  assert.deepEqual(refused, { allowed: false, retryAfterMs: 50_000 });
  assert.equal(attempt('k', limit, start + 60_000).allowed, true, 'a new window starts afresh');
  assert.equal(attempt('other', limit, start).allowed, true, 'keys are counted apart');
});

test('log-in is limited per address and per account', () => {
  resetRateLimits();
  const now = 5_000_000;
  for (let i = 0; i < LOGIN_LIMIT.attempts; i++) assert.equal(allowLogin('1.2.3.4', `user${i}@example.com`, now).allowed, true);
  assert.equal(allowLogin('1.2.3.4', 'fresh@example.com', now).allowed, false, 'one address cannot try many accounts');

  resetRateLimits();
  for (let i = 0; i < LOGIN_LIMIT.attempts; i++) assert.equal(allowLogin(`10.0.0.${i}`, 'Target@Example.com', now).allowed, true);
  assert.equal(allowLogin('10.0.1.1', 'target@example.com', now).allowed, false, 'many addresses cannot try one account');
});

test('sign-up is limited per address and says when to try again', () => {
  resetRateLimits();
  const now = 9_000_000;
  for (let i = 0; i < SIGNUP_LIMIT.attempts; i++) assert.equal(allowSignup('5.6.7.8', now).allowed, true);
  const refused = allowSignup('5.6.7.8', now);
  assert.equal(refused.allowed, false);
  if (!refused.allowed) assert.equal(tooManyMessage(refused), 'Too many attempts. Try again in 60 minutes.');
  assert.equal(allowSignup('5.6.7.9', now).allowed, true);
});
