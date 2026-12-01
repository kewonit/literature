import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/lib/db';
import { creditLedger, payments, users } from '@/lib/db/schema';
import type { Pack } from '@/lib/polar';
import { getUser } from '@/lib/users';

const PaidOrder = z.object({
  type: z.literal('order.paid'),
  data: z.object({
    id: z.string().min(1),
    status: z.string().nullish(),
    paid: z.boolean().nullish(),
    product_id: z.string().nullish(),
    product: z.object({ id: z.string() }).nullish(),
    total_amount: z.number().nullish(),
    amount: z.number().nullish(),
    currency: z.string().nullish(),
    checkout_id: z.string().nullish(),
    metadata: z.record(z.string(), z.unknown()).nullish(),
    customer: z.object({ external_id: z.string().nullish() }).nullish(),
  }),
});

export type Fulfilment =
  | { status: 'credited'; userId: string; credits: number }
  | { status: 'duplicate' }
  | { status: 'ignored'; reason: string };

const ignored = (reason: string): Fulfilment => ({ status: 'ignored', reason });

// Adds the credits for a paid order exactly once: the payment row, the ledger
// row and the new balance go in one transaction, and a redelivered order finds
// its payment row and changes nothing.
export function fulfilOrder(event: unknown, packs: Pack[], webhookId?: string | null): Fulfilment {
  const type = (event as { type?: unknown } | null)?.type;
  if (type !== 'order.paid') return ignored(`event ${String(type)}`);
  const parsed = PaidOrder.safeParse(event);
  if (!parsed.success) return ignored('malformed order');
  const order = parsed.data.data;
  if (order.status !== 'paid' && order.paid !== true) return ignored(`order ${order.id} is not paid`);
  const metadataUser = order.metadata?.user_id;
  const userId = (typeof metadataUser === 'string' && metadataUser) || order.customer?.external_id;
  if (!userId || !getUser(userId)) return ignored(`order ${order.id} has no known user`);
  const productId = order.product_id ?? order.product?.id;
  const pack = packs.find(candidate => candidate.productId === productId);
  if (!pack) return ignored(`order ${order.id} is for unknown product ${productId}`);

  return db.transaction(tx => {
    const { changes } = tx.insert(payments).values({
      id: order.id,
      userId,
      productId: pack.productId,
      credits: pack.credits,
      amountCents: order.total_amount ?? order.amount ?? 0,
      currency: order.currency ?? 'usd',
      webhookId: webhookId ?? null,
      checkoutId: order.checkout_id ?? null,
    }).onConflictDoNothing().run();
    if (!changes) return { status: 'duplicate' as const };
    const ledger = tx.insert(creditLedger).values({ userId, delta: pack.credits, reason: 'purchase', ref: order.id }).onConflictDoNothing().run();
    if (ledger.changes) tx.update(users).set({ credits: sql`${users.credits} + ${pack.credits}` }).where(eq(users.id, userId)).run();
    return { status: 'credited' as const, userId, credits: pack.credits };
  });
}

export function paymentForCheckout(userId: string, checkoutId: string) {
  return db.select({ credits: payments.credits }).from(payments)
    .where(and(eq(payments.userId, userId), eq(payments.checkoutId, checkoutId))).get();
}
