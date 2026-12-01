import assert from 'node:assert/strict';
import test from 'node:test';

import { freshDataDir } from './testing';

freshDataDir();
delete process.env.STARTER_CREDITS;
const { eq, sql } = await import('drizzle-orm');
const { db } = await import('./db');
const { books, creditLedger, jobs, users } = await import('./db/schema');
const { DEFAULT_CONTROL, DEFAULT_FORMULAS } = await import('./book/settings');
const { createBook, listLedger } = await import('./credits');
const { getJob } = await import('./jobs');
const { createUser, getUser } = await import('./users');

const settings = (pages: number) => ({ pages, cover: 'type' as const, story: {}, formulas: DEFAULT_FORMULAS, control: DEFAULT_CONTROL });
const ledgerOf = (userId: string) => db.select().from(creditLedger).where(eq(creditLedger.userId, userId)).all();
const jobCount = () => db.select().from(jobs).all().length;

// The balance always equals the sum of the user's ledger.
function assertBalanced(userId: string) {
  assert.equal(getUser(userId)?.credits, ledgerOf(userId).reduce((sum, row) => sum + row.delta, 0));
}

test('a book takes its credits and writes one ledger row for its job', async () => {
  const user = (await createUser({ email: 'buyer@example.com', name: 'Buyer', password: 'password1' }))!;
  const result = createBook(user.id, 'A lighthouse keeper', settings(60));
  assert.ok('id' in result);
  assert.equal(getUser(user.id)?.credits, 4);
  const job = getJob(result.id);
  assert.equal(job?.ownerId, user.id);
  assert.equal(job?.status, 'queued');
  assert.ok(db.select().from(books).where(eq(books.id, result.id)).get());
  const row = ledgerOf(user.id).find(entry => entry.reason === 'book');
  assert.deepEqual({ delta: row?.delta, ref: row?.ref }, { delta: -6, ref: result.id });
  assert.equal(listLedger(user.id)[0].title, null, 'the book has no title until it is planned');
  assertBalanced(user.id);
});

test('a book the balance cannot cover is refused and changes nothing', async () => {
  const user = (await createUser({ email: 'low@example.com', name: 'Low', password: 'password1' }))!;
  assert.ok('id' in createBook(user.id, 'First', settings(100)));
  const before = jobCount();
  const result = createBook(user.id, 'Second', settings(5));
  assert.deepEqual(result, { error: 'credits', cost: 1, balance: 0 });
  assert.equal(jobCount(), before);
  assert.equal(getUser(user.id)?.credits, 0);
  assert.equal(ledgerOf(user.id).length, 2);
  assertBalanced(user.id);
});

test('an admin is not charged', async () => {
  const user = (await createUser({ email: 'boss@example.com', name: 'Boss', password: 'password1', role: 'admin' }))!;
  const result = createBook(user.id, 'Free', settings(200));
  assert.ok('id' in result);
  assert.equal(getUser(user.id)?.credits, 0);
  assert.equal(ledgerOf(user.id).length, 0);
});

test('when any write fails, the balance, the ledger and the job all roll back', async () => {
  const user = (await createUser({ email: 'atomic@example.com', name: 'Atomic', password: 'password1' }))!;
  const before = jobCount();
  db.run(sql`create temp trigger fail_book_ledger before insert on credit_ledger when new.reason = 'book' begin select raise(abort, 'ledger down'); end`);
  try {
    assert.throws(() => createBook(user.id, 'Doomed', settings(60)));
  } finally {
    db.run(sql`drop trigger fail_book_ledger`);
  }
  assert.equal(getUser(user.id)?.credits, 10);
  assert.equal(jobCount(), before);
  assert.equal(ledgerOf(user.id).length, 1);
  assertBalanced(user.id);
});

test('two books in a row cannot spend the same credits twice', async () => {
  const user = (await createUser({ email: 'twice@example.com', name: 'Twice', password: 'password1' }))!;
  const first = createBook(user.id, 'One', settings(60));
  const second = createBook(user.id, 'Two', settings(60));
  assert.ok('id' in first);
  assert.deepEqual(second, { error: 'credits', cost: 6, balance: 4 });
  assert.equal(db.select().from(users).where(eq(users.id, user.id)).get()?.credits, 4);
  assertBalanced(user.id);
});
