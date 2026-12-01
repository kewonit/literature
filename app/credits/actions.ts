'use server';

import { redirect } from 'next/navigation';

import { CheckoutError, createCheckout, polarConfig } from '@/lib/polar';
import { requireUser } from '@/lib/session';
import { appUrl } from '@/lib/url';

// The product travels in the form rather than through .bind: a bound action in
// useActionState loops in React's server render when the form posts before hydration.
export async function buy(_: unknown, form: FormData): Promise<{ error: string } | null> {
  const productId = String(form.get('productId') ?? '');
  const user = await requireUser();
  const config = polarConfig();
  if (!config) return { error: 'Purchases are not enabled.' };
  const pack = config.packs.find(candidate => candidate.productId === productId);
  if (!pack) return { error: 'That pack is no longer offered.' };
  let url: string;
  try {
    url = await createCheckout(config, pack, user, await appUrl());
  } catch (error) {
    return { error: error instanceof CheckoutError ? error.message : 'The checkout could not be opened.' };
  }
  // Outside the try: redirect works by throwing.
  redirect(url);
}
