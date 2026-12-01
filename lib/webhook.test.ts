import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';

import { signWebhook, verifyWebhook } from './webhook';

const raw = randomBytes(24);
const SECRET = `whsec_${raw.toString('base64')}`;
const STANDARD = raw; // the base64 decoding of the secret after whsec_
const POLAR = Buffer.from(SECRET, 'utf8'); // the whole secret as text

const body = JSON.stringify({ type: 'order.paid', data: { id: 'order_1' } });
const now = Date.now();
const timestamp = String(Math.floor(now / 1000));
const id = 'msg_2abc';
const headers = (signature: string, at = timestamp) => ({ id, timestamp: at, signature });

test('a signature is accepted under the Standard Webhooks key and the Polar key', () => {
  assert.equal(verifyWebhook(SECRET, headers(`v1,${signWebhook(STANDARD, id, timestamp, body)}`), body, now), true);
  assert.equal(verifyWebhook(SECRET, headers(`v1,${signWebhook(POLAR, id, timestamp, body)}`), body, now), true);
});

test('a secret without the whsec_ prefix still verifies both ways', () => {
  const bare = raw.toString('base64');
  assert.equal(verifyWebhook(bare, headers(`v1,${signWebhook(raw, id, timestamp, body)}`), body, now), true);
  assert.equal(verifyWebhook(bare, headers(`v1,${signWebhook(Buffer.from(bare), id, timestamp, body)}`), body, now), true);
});

test('a signature made with another secret is refused', () => {
  const other = randomBytes(24);
  assert.equal(verifyWebhook(SECRET, headers(`v1,${signWebhook(other, id, timestamp, body)}`), body, now), false);
  assert.equal(verifyWebhook(`whsec_${other.toString('base64')}`, headers(`v1,${signWebhook(STANDARD, id, timestamp, body)}`), body, now), false);
});

test('a changed body, id or timestamp breaks the signature', () => {
  const signature = `v1,${signWebhook(STANDARD, id, timestamp, body)}`;
  assert.equal(verifyWebhook(SECRET, headers(signature), body.replace('order_1', 'order_2'), now), false);
  assert.equal(verifyWebhook(SECRET, headers(signature), `${body} `, now), false);
  assert.equal(verifyWebhook(SECRET, { ...headers(signature), id: 'msg_other' }, body, now), false);
  assert.equal(verifyWebhook(SECRET, headers(signature, String(Number(timestamp) + 1)), body, now), false);
});

test('a timestamp more than five minutes away is refused even when signed', () => {
  for (const offset of [-301, 301, -3600]) {
    const at = String(Math.floor(now / 1000) + offset);
    assert.equal(verifyWebhook(SECRET, headers(`v1,${signWebhook(STANDARD, id, at, body)}`, at), body, now), false, `offset ${offset}`);
  }
  const edge = String(Math.floor(now / 1000) - 299);
  assert.equal(verifyWebhook(SECRET, headers(`v1,${signWebhook(STANDARD, id, edge, body)}`, edge), body, now), true);
});

test('any one of several signatures may match, but only v1 entries count', () => {
  const good = signWebhook(STANDARD, id, timestamp, body);
  const bad = signWebhook(randomBytes(24), id, timestamp, body);
  assert.equal(verifyWebhook(SECRET, headers(`v1,${bad} v1,${good}`), body, now), true);
  assert.equal(verifyWebhook(SECRET, headers(`v1,${good} v1,${bad}`), body, now), true);
  assert.equal(verifyWebhook(SECRET, headers(`v1,${bad} v1,${bad}`), body, now), false);
  assert.equal(verifyWebhook(SECRET, headers(`v2,${good}`), body, now), false);
  assert.equal(verifyWebhook(SECRET, headers(good), body, now), false);
});

test('missing headers or a missing secret are refused', () => {
  const signature = `v1,${signWebhook(STANDARD, id, timestamp, body)}`;
  assert.equal(verifyWebhook(SECRET, { id: null, timestamp, signature }, body, now), false);
  assert.equal(verifyWebhook(SECRET, { id, timestamp: null, signature }, body, now), false);
  assert.equal(verifyWebhook(SECRET, { id, timestamp, signature: null }, body, now), false);
  assert.equal(verifyWebhook(SECRET, { id, timestamp: 'soon', signature }, body, now), false);
  assert.equal(verifyWebhook('', headers(signature), body, now), false);
});
