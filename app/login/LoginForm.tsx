'use client';

import Link from 'next/link';
import { useActionState } from 'react';

import { login } from './actions';

export default function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(login, null);
  return (
    <form action={action} className="stack auth-form">
      <input type="hidden" name="next" value={next} />
      <input className="field" type="email" name="email" placeholder="Email" aria-label="Email" autoComplete="email" defaultValue={state?.email} autoFocus required />
      <input className="field" type="password" name="password" placeholder="Password" aria-label="Password" autoComplete="current-password" required />
      {state?.error && <p className="error">{state.error}</p>}
      <button className="btn" disabled={pending}>Log in</button>
      <p className="small">No account? <Link href={`/signup?next=${encodeURIComponent(next)}`}>Sign up</Link></p>
    </form>
  );
}
