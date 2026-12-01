import assert from 'node:assert/strict';
import test from 'node:test';

import { freshDataDir } from './testing';

freshDataDir();
delete process.env.STARTER_CREDITS;
const { eq } = await import('drizzle-orm');
const { db } = await import('./db');
const { creditLedger, payments } = await import('./db/schema');
const { fulfilOrder, paymentForCheckout } = await import('./payments');
const { parsePacks } = await import('./polar');
const { createUser, getUser } = await import('./users');

const packs = parsePacks('prod_small:50:50 credits, prod_large:120:120 credits');

const paid = (order: string, data: Record<string, unknown>) => ({
  type: 'order.paid',
  data: { id: order, status: 'paid', paid: true, total_amount: 500, currency: 'usd', product_id: 'prod_small', ...data },
});

test('packs are parsed from POLAR_PACKS and validated', () => {
  assert.deepEqual(packs, [
    { productId: 'prod_small', credits: 50, label: '50 credits' },
    { productId: 'prod_large', credits: 120, label: '120 credits' },
  ]);
  assert.deepEqual(parsePacks(''), []);
  assert.deepEqual(parsePacks('prod_x:10'), [{ productId: 'prod_x', credits: 10, label: '10 credits' }]);
  assert.throws(() => parsePacks('prod_x:ten:Ten'));
  assert.throws(() => parsePacks('prod_x:10:A,prod_x:20:B'));
  assert.throws(() => parsePacks(':10:Nothing'));
});

test('a paid order adds its credits once, however often it is delivered', async () => {
  const user = (await createUser({ email: 'payer@example.com', name: 'Payer', password: 'password1' }))!;
  const event = paid('order_1', { checkout_id: 'checkout_1', metadata: { user_id: user.id, credits: 9999 } });
  assert.deepEqual(fulfilOrder(event, packs, 'msg_1'), { status: 'credited', userId: user.id, credits: 50 });
  assert.deepEqual(fulfilOrder(event, packs, 'msg_1'), { status: 'duplicate' });
  assert.deepEqual(fulfilOrder(event, packs, 'msg_2'), { status: 'duplicate' });
  assert.equal(getUser(user.id)?.credits, 60, 'the pack sets the credits, not the metadata');
  const purchases = db.select().from(creditLedger).where(eq(creditLedger.reason, 'purchase')).all();
  assert.deepEqual(purchases.map(({ userId, delta, ref }) => ({ userId, delta, ref })), [{ userId: user.id, delta: 50, ref: 'order_1' }]);
  const payment = db.select().from(payments).where(eq(payments.id, 'order_1')).get();
  assert.deepEqual(
    { userId: payment?.userId, productId: payment?.productId, credits: payment?.credits, amountCents: payment?.amountCents, currency: payment?.currency, webhookId: payment?.webhookId },
    { userId: user.id, productId: 'prod_small', credits: 50, amountCents: 500, currency: 'usd', webhookId: 'msg_1' },
  );
  assert.deepEqual(paymentForCheckout(user.id, 'checkout_1'), { credits: 50 });
  assert.equal(paymentForCheckout(user.id, 'checkout_other'), undefined);
});

test('the customer external id names the user when the metadata does not', async () => {
  const user = (await createUser({ email: 'external@example.com', name: 'External', password: 'password1' }))!;
  const event = paid('order_2', { product_id: 'prod_large', customer: { external_id: user.id } });
  assert.equal(fulfilOrder(event, packs).status, 'credited');
  assert.equal(getUser(user.id)?.credits, 130);
});

test('an unknown product, an unknown user or an unpaid order adds nothing', async () => {
  const user = (await createUser({ email: 'ignored@example.com', name: 'Ignored', password: 'password1' }))!;
  const metadata = { user_id: user.id };
  assert.equal(fulfilOrder(paid('order_3', { product_id: 'prod_unknown', metadata }), packs).status, 'ignored');
  assert.equal(fulfilOrder(paid('order_4', { metadata: { user_id: 'nobody' } }), packs).status, 'ignored');
  assert.equal(fulfilOrder(paid('order_5', {}), packs).status, 'ignored');
  assert.equal(fulfilOrder(paid('order_6', { status: 'pending', paid: false, metadata }), packs).status, 'ignored');
  assert.equal(fulfilOrder(paid('order_7', { metadata }), []).status, 'ignored');
  assert.equal(getUser(user.id)?.credits, 10);
  assert.equal(db.select().from(payments).where(eq(payments.userId, user.id)).all().length, 0);
});

test('events other than order.paid are ignored', async () => {
  const user = (await createUser({ email: 'events@example.com', name: 'Events', password: 'password1' }))!;
  for (const type of ['order.created', 'order.refunded', 'checkout.updated', undefined]) {
    assert.equal(fulfilOrder({ ...paid(`order_${type}`, { metadata: { user_id: user.id } }), type }, packs).status, 'ignored');
  }
  assert.equal(fulfilOrder(null, packs).status, 'ignored');
  assert.equal(fulfilOrder({ type: 'order.paid', data: {} }, packs).status, 'ignored');
  assert.equal(getUser(user.id)?.credits, 10);
});
