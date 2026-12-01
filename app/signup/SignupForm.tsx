'use client';

import Link from 'next/link';
import { useActionState } from 'react';

import { signup } from './actions';

export default function SignupForm({ next, starter }: { next: string; starter: number }) {
  const [state, action, pending] = useActionState(signup, null);
  return (
    <form action={action} className="stack auth-form">
      <input type="hidden" name="next" value={next} />
      <input className="field" name="name" placeholder="Name" aria-label="Name" autoComplete="name" defaultValue={state?.name} autoFocus required maxLength={80} />
      <input className="field" type="email" name="email" placeholder="Email" aria-label="Email" autoComplete="email" defaultValue={state?.email} required />
      <input className="field" type="password" name="password" placeholder="Password, 8 characters or more" aria-label="Password" autoComplete="new-password" minLength={8} required />
      <input className="field" type="password" name="confirm" placeholder="Password again" aria-label="Confirm password" autoComplete="new-password" minLength={8} required />
      {state?.error && <p className="error">{state.error}</p>}
      <button className="btn" disabled={pending}>Sign up</button>
      <p className="small">
        {starter > 0 && <>You start with {starter} credits. </>}
        Have an account? <Link href={`/login?next=${encodeURIComponent(next)}`}>Log in</Link>
      </p>
    </form>
  );
}
