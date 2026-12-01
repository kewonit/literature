import { fulfilOrder } from '@/lib/payments';
import { polarPacks } from '@/lib/polar';
import { verifyWebhook } from '@/lib/webhook';

// Polar's order events. The signature covers the exact bytes sent, so the raw
// text is checked before anything parses it.
export async function POST(request: Request) {
  const body = await request.text();
  const secret = process.env.POLAR_WEBHOOK_SECRET?.trim() ?? '';
  const headers = {
    id: request.headers.get('webhook-id'),
    timestamp: request.headers.get('webhook-timestamp'),
    signature: request.headers.get('webhook-signature'),
  };
  if (!secret) console.error('[polar] POLAR_WEBHOOK_SECRET is not set; refusing webhook');
  if (!verifyWebhook(secret, headers, body)) return new Response(null, { status: 403 });

  let event: unknown;
  try {
    event = JSON.parse(body);
  } catch {
    return new Response(null, { status: 400 });
  }
  const result = fulfilOrder(event, polarPacks(), headers.id);
  if (result.status === 'credited') console.log(`[polar] ${result.credits} credits for user ${result.userId}`);
  else if (result.status === 'ignored') console.warn(`[polar] ignored ${result.reason}`);
  return new Response(null, { status: 202 });
}
