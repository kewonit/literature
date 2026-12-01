'use client';

import { useActionState } from 'react';

import { buy } from './actions';

export default function BuyButton({ productId, label, disabled }: { productId: string; label: string; disabled?: boolean }) {
  const [state, action, pending] = useActionState(buy, null);
  return (
    <form action={action} className="buy">
      <input type="hidden" name="productId" value={productId} />
      <button className="btn" disabled={disabled || pending}>{pending ? 'Opening checkout' : `Buy ${label}`}</button>
      {state?.error && <p className="error">{state.error}</p>}
    </form>
  );
}
