import Link from 'next/link';

import type { LedgerReason } from '@/lib/db/schema';
import { listLedger } from '@/lib/credits';
import { paymentForCheckout } from '@/lib/payments';
import { polarConfig, polarPacks } from '@/lib/polar';
import { PAGES_PER_CREDIT } from '@/lib/price';
import { requireUser } from '@/lib/session';
import BuyButton from './BuyButton';
import Refresh from './Refresh';

const REASONS: Record<LedgerReason, string> = { signup: 'Welcome credits', purchase: 'Purchase', book: 'Book', admin: 'Adjustment' };

const day = (value: Date) => value.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export default async function Credits({ searchParams }: { searchParams: Promise<{ checkout_id?: string }> }) {
  const user = await requireUser();
  const { checkout_id: checkoutId } = await searchParams;
  const config = polarConfig();
  // Packs still show while purchases are off, with their buttons disabled.
  const packs = config?.packs ?? polarPacks();
  const paid = checkoutId ? paymentForCheckout(user.id, checkoutId) : undefined;
  const ledger = listLedger(user.id);

  return (
    <main className="page">
      <div className="stack">
        <h1 className="page-title credits-balance">
          <span className="math-value">{user.credits}</span> {user.credits === 1 ? 'credit' : 'credits'}
        </h1>
        <p className="small">A book costs one credit for every {PAGES_PER_CREDIT} pages, rounded up, so 60 pages cost 6 credits. A retry of a failed book is free.</p>
        {user.role === 'admin' && <p className="small">This is an admin account, so its books are free.</p>}
        {checkoutId && (paid ? (
          <p className="notice">Payment received, credits added.</p>
        ) : (
          <>
            <p className="notice">Payment is being confirmed. The credits appear here when Polar confirms it.</p>
            <Refresh />
          </>
        ))}
      </div>

      <section className="stack" aria-label="Credit packs">
        <h2 className="range-line">Packs</h2>
        {packs.map(pack => <BuyButton key={pack.productId} productId={pack.productId} label={pack.label} disabled={!config} />)}
        {!config && <p className="small">Purchases are not enabled on this server yet.</p>}
      </section>

      <section aria-label="History">
        <h2 className="range-line">History</h2>
        {ledger.length ? (
          <ul className="rows ledger">
            {ledger.map(entry => (
              <li key={entry.id}>
                {entry.reason === 'book' && entry.ref ? <Link href={`/b/${entry.ref}`}>{entry.title ?? REASONS.book}</Link> : <span>{REASONS[entry.reason]}</span>}
                <span className="meta">{day(entry.createdAt)} · {entry.delta > 0 ? `+${entry.delta}` : entry.delta}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="small">No changes yet.</p>
        )}
      </section>
    </main>
  );
}
