import { createHmac, timingSafeEqual } from 'node:crypto';

export const WEBHOOK_TOLERANCE_SECONDS = 300;

export type WebhookHeaders = { id: string | null; timestamp: string | null; signature: string | null };

// Standard Webhooks key the HMAC with the base64 decoding of the secret after
// `whsec_`; Polar's own SDK keys it with the UTF-8 bytes of the whole secret.
// Either may sign a delivery, so both are tried.
export function webhookKeys(secret: string) {
  const keys = [Buffer.from(secret, 'utf8')];
  const decoded = Buffer.from(secret.replace(/^whsec_/, ''), 'base64');
  if (decoded.length) keys.unshift(decoded);
  return keys;
}

export function signWebhook(key: Buffer, id: string, timestamp: string, body: string) {
  return createHmac('sha256', key).update(`${id}.${timestamp}.${body}`).digest('base64');
}

// The signature header holds one or more space-separated `v1,<base64>` entries;
// any one that matches under either key is enough.
export function verifyWebhook(secret: string, headers: WebhookHeaders, body: string, now = Date.now()) {
  const { id, timestamp, signature } = headers;
  if (!secret || !id || !timestamp || !signature || !/^\d+$/.test(timestamp)) return false;
  if (Math.abs(now / 1000 - Number(timestamp)) > WEBHOOK_TOLERANCE_SECONDS) return false;
  const expected = webhookKeys(secret).map(key => Buffer.from(signWebhook(key, id, timestamp, body), 'base64'));
  return signature.split(' ').some(entry => {
    const [version, value] = entry.split(',');
    if (version !== 'v1' || !value) return false;
    const given = Buffer.from(value, 'base64');
    return expected.some(digest => digest.length === given.length && timingSafeEqual(digest, given));
  });
}
