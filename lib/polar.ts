import { z } from 'zod';

// Polar sells one-time credit packs. POLAR_PACKS lists them as
// `product_id:credits:label`, comma-separated; the credits a payment adds
// always come from this list, never from the order's metadata.
const Pack = z.object({
  productId: z.string().trim().min(1),
  credits: z.number().int().positive(),
  label: z.string().trim().min(1),
});
const Packs = z.array(Pack).refine(packs => new Set(packs.map(pack => pack.productId)).size === packs.length, 'A product id appears twice');
export type Pack = z.infer<typeof Pack>;

export function parsePacks(raw: string | undefined): Pack[] {
  if (!raw?.trim()) return [];
  return Packs.parse(raw.split(',').map(entry => entry.trim()).filter(Boolean).map(entry => {
    const [productId = '', credits = '', ...label] = entry.split(':');
    return { productId, credits: Number(credits), label: label.join(':').trim() || `${credits} credits` };
  }));
}

export function polarPacks() {
  try {
    return parsePacks(process.env.POLAR_PACKS);
  } catch (error) {
    console.error('[polar] POLAR_PACKS is invalid:', error instanceof Error ? error.message : error);
    return [];
  }
}

const Server = z.enum(['sandbox', 'production']);
const API = { sandbox: 'https://sandbox-api.polar.sh', production: 'https://api.polar.sh' };

export type PolarConfig = { token: string; api: string; packs: Pack[] };

// Purchases need a token to open checkouts, a webhook secret to confirm them and at least one pack.
export function polarConfig(): PolarConfig | null {
  const token = process.env.POLAR_ACCESS_TOKEN?.trim();
  const server = Server.safeParse(process.env.POLAR_SERVER?.trim() || 'sandbox');
  const packs = polarPacks();
  if (!token || !process.env.POLAR_WEBHOOK_SECRET?.trim() || !server.success || !packs.length) return null;
  return { token, api: API[server.data], packs };
}

export class CheckoutError extends Error {}

function errorDetail(text: string) {
  try {
    const body = JSON.parse(text) as { detail?: unknown; error?: unknown };
    const detail = body.detail ?? body.error;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail)) return detail.map(item => (item as { msg?: string })?.msg).filter(Boolean).join('; ');
  } catch {}
  return text.slice(0, 200);
}

// Opens a hosted checkout and returns its URL. Polar fills in {CHECKOUT_ID} on the way back.
export async function createCheckout(config: PolarConfig, pack: Pack, user: { id: string; email: string; name: string }, appUrl: string) {
  let response: Response;
  try {
    response = await fetch(`${config.api}/v1/checkouts/`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        products: [pack.productId],
        success_url: `${appUrl}/credits?checkout_id={CHECKOUT_ID}`,
        customer_email: user.email,
        customer_name: user.name,
        external_customer_id: user.id,
        metadata: { user_id: user.id, credits: pack.credits, pack: pack.label },
      }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    console.error('[polar] checkout request failed:', error);
    throw new CheckoutError('Could not reach Polar. Try again in a moment.');
  }
  if (!response.ok) {
    const text = await response.text().catch(() => '');
    console.error(`[polar] checkout failed: ${response.status} ${text.slice(0, 500)}`);
    const detail = errorDetail(text);
    throw new CheckoutError(`Polar refused the checkout (${response.status})${detail ? `: ${detail}` : ''}`);
  }
  const body = await response.json().catch(() => null) as { url?: unknown } | null;
  if (typeof body?.url !== 'string') throw new CheckoutError('Polar did not return a checkout page');
  return body.url;
}
