import assert from 'node:assert/strict';
import test from 'node:test';

import { freshDataDir } from './testing';

freshDataDir();
const { eq } = await import('drizzle-orm');
const { db } = await import('./db');
const { jobs } = await import('./db/schema');
const { canManage, canRead, manageableJob, readableJob } = await import('./access');
const { createJob, getJob } = await import('./jobs');
const { createShareLink, listBookShares, listShareLinks, listSharedWith, revokeShareLink, sharedJob, shareWithEmail, unshare } = await import('./shares');
const { createUser } = await import('./users');

const owner = (await createUser({ email: 'owner@example.com', name: 'Owner', password: 'password1' }))!;
const friend = (await createUser({ email: 'friend@example.com', name: 'Friend', password: 'password1' }))!;
const stranger = (await createUser({ email: 'stranger@example.com', name: 'Stranger', password: 'password1' }))!;
const admin = (await createUser({ email: 'admin@example.com', name: 'Admin', password: 'password1', role: 'admin' }))!;

function finishedBook(ownerId: string) {
  const id = createJob('A finished book', { pages: 50 }, ownerId);
  db.update(jobs).set({ status: 'done', title: 'Finished' }).where(eq(jobs.id, id)).run();
  return id;
}

test('a live link opens its book; a revoked or unknown one does not', () => {
  const id = finishedBook(owner.id);
  const token = createShareLink(id, owner.id);
  assert.match(token, /^[\w-]{22}$/);
  assert.equal(sharedJob(token)?.id, id);
  assert.deepEqual(listShareLinks(id).map(link => link.token), [token]);

  revokeShareLink('another-book', token);
  assert.equal(sharedJob(token)?.id, id, 'a revoke names the book it belongs to');
  revokeShareLink(id, token);
  assert.equal(sharedJob(token), undefined);
  assert.deepEqual(listShareLinks(id), []);

  assert.equal(sharedJob('A'.repeat(22)), undefined);
  assert.equal(sharedJob('not a token'), undefined);
  assert.equal(sharedJob(''), undefined);
});

test('a link to a book that is not finished opens nothing', () => {
  const id = createJob('Still writing', { pages: 50 }, owner.id);
  const token = createShareLink(id, owner.id);
  assert.equal(sharedJob(token), undefined);
});

test("another user's book is not readable until it is shared with them", () => {
  const id = finishedBook(owner.id);
  const job = getJob(id)!;
  assert.equal(canRead(owner, job), true);
  assert.equal(canRead(stranger, job), false);
  assert.equal(readableJob(stranger, id), undefined);
  assert.equal(readableJob(undefined, id), undefined);
  assert.equal(readableJob(stranger, 'no-such-book'), undefined);

  assert.equal(shareWithEmail(job, 'FRIEND@example.com', owner.id), 'shared');
  assert.equal(shareWithEmail(job, 'friend@example.com', owner.id), 'already');
  assert.equal(shareWithEmail(job, 'owner@example.com', owner.id), 'owner');
  assert.equal(shareWithEmail(job, 'nobody@example.com', owner.id), 'no-account');
  assert.deepEqual(listBookShares(id), [{ userId: friend.id, name: 'Friend', email: 'friend@example.com' }]);

  assert.equal(readableJob(friend, id)?.id, id);
  assert.equal(manageableJob(friend, id), undefined, 'a reader may not retry, share or revoke');
  assert.equal(readableJob(stranger, id), undefined);
  assert.deepEqual(listSharedWith(friend.id).map(shared => shared.id), [id]);
  assert.deepEqual(listSharedWith(stranger.id), []);

  unshare(id, friend.id);
  assert.equal(readableJob(friend, id), undefined);
  assert.deepEqual(listSharedWith(friend.id), []);
});

test('an admin may read and manage any book; only the owner otherwise', () => {
  const id = finishedBook(owner.id);
  const job = getJob(id)!;
  assert.equal(canManage(owner, job), true);
  assert.equal(canManage(admin, job), true);
  assert.equal(canManage(stranger, job), false);
  assert.equal(readableJob(admin, id)?.id, id);
  assert.equal(manageableJob(admin, id)?.id, id);
  assert.equal(manageableJob(stranger, id), undefined);
});
