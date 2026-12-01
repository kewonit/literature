import assert from 'node:assert/strict';
import test from 'node:test';

import { hashPassword, verifyPassword } from './password';

test('a hash verifies its own password and no other', async () => {
  const stored = await hashPassword('correct horse battery');
  assert.match(stored, /^scrypt\$32768\$8\$1\$[\w-]{22}\$[\w-]{43}$/);
  assert.equal(await verifyPassword('correct horse battery', stored), true);
  assert.equal(await verifyPassword('correct horse battery ', stored), false);
  assert.equal(await verifyPassword('Correct horse battery', stored), false);
  assert.equal(await verifyPassword('', stored), false);
});

test('each hash has its own salt', async () => {
  const [a, b] = await Promise.all([hashPassword('same password'), hashPassword('same password')]);
  assert.notEqual(a, b);
  assert.equal(await verifyPassword('same password', a), true);
  assert.equal(await verifyPassword('same password', b), true);
});

test('a malformed or tampered hash never verifies', async () => {
  const stored = await hashPassword('password1');
  const parts = stored.split('$');
  const flipped = parts.slice(0, 5).concat(`${parts[5][0] === 'A' ? 'B' : 'A'}${parts[5].slice(1)}`).join('$');
  assert.equal(await verifyPassword('password1', flipped), false);
  assert.equal(await verifyPassword('password1', ''), false);
  assert.equal(await verifyPassword('password1', 'bcrypt$x$y'), false);
  assert.equal(await verifyPassword('password1', stored.replace('$32768$', '$abc$')), false);
});
