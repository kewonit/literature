import assert from 'node:assert/strict';
import test from 'node:test';

import { freshDataDir } from './testing';

freshDataDir();
delete process.env.STARTER_CREDITS;
const { eq } = await import('drizzle-orm');
const { db } = await import('./db');
const { creditLedger, jobs } = await import('./db/schema');
const { createJob, getJob } = await import('./jobs');
const { authenticate, createUser, findUserByEmail } = await import('./users');

test('a new user starts with the starter credits, recorded in the ledger', async () => {
  const user = await createUser({ email: '  Reader@Example.COM ', name: ' Ada ', password: 'password1' });
  assert.ok(user);
  assert.equal(user.email, 'reader@example.com');
  assert.equal(user.name, 'Ada');
  assert.equal(user.role, 'user');
  assert.equal(user.credits, 10);
  const ledger = db.select().from(creditLedger).where(eq(creditLedger.userId, user.id)).all();
  assert.deepEqual(ledger.map(({ delta, reason, ref }) => ({ delta, reason, ref })), [{ delta: 10, reason: 'signup', ref: user.id }]);
  assert.equal('passwordHash' in user, false, 'the hash stays inside lib/users');
});

test('an email can only be taken once, whatever its case', async () => {
  assert.ok(await createUser({ email: 'twice@example.com', name: 'One', password: 'password1' }));
  assert.equal(await createUser({ email: 'TWICE@example.com', name: 'Two', password: 'password2' }), undefined);
  assert.equal(findUserByEmail('Twice@Example.com')?.name, 'One');
});

test('STARTER_CREDITS sets the starting balance', async () => {
  process.env.STARTER_CREDITS = '3';
  try {
    assert.equal((await createUser({ email: 'three@example.com', name: 'Three', password: 'password1' }))?.credits, 3);
  } finally {
    delete process.env.STARTER_CREDITS;
  }
});

test('login checks the password and ignores the case of the email', async () => {
  const user = await createUser({ email: 'login@example.com', name: 'Login', password: 'open sesame' });
  assert.equal((await authenticate('LOGIN@example.com', 'open sesame'))?.id, user?.id);
  assert.equal(await authenticate('login@example.com', 'open sesame!'), null);
  assert.equal(await authenticate('nobody@example.com', 'open sesame'), null);
});

test('the first admin login creates the admin and claims books without an owner', async () => {
  process.env.ADMIN_EMAIL = 'Owner@Example.com';
  process.env.ADMIN_PASSWORD = 'admin password';
  try {
    const reader = await createUser({ email: 'someone@example.com', name: 'Someone', password: 'password1' });
    const orphan = createJob('an old book', { pages: 50 });
    const owned = createJob('a reader book', { pages: 50 }, reader!.id);

    assert.equal(await authenticate('owner@example.com', 'wrong'), null);
    assert.equal(findUserByEmail('owner@example.com'), undefined, 'a wrong password creates nothing');

    const admin = await authenticate('owner@example.com', 'admin password');
    assert.ok(admin);
    assert.equal(admin.role, 'admin');
    assert.equal(admin.credits, 0);
    assert.equal(getJob(orphan)?.ownerId, admin.id);
    assert.equal(getJob(owned)?.ownerId, reader!.id, 'books with an owner keep it');

    // A second login finds the same account and claims books seeded since.
    const later = createJob('a seeded book', { pages: 50 });
    assert.equal((await authenticate('OWNER@example.com', 'admin password'))?.id, admin.id);
    assert.equal(getJob(later)?.ownerId, admin.id);
    assert.equal(db.select().from(jobs).all().filter(job => job.ownerId === null).length, 0);
  } finally {
    delete process.env.ADMIN_EMAIL;
    delete process.env.ADMIN_PASSWORD;
  }
});
