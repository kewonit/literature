'use client';

import { useActionState, useState } from 'react';

import { createLink, removeShare, revokeLink, shareWithUser } from './actions';

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };
  return <button type="button" className="text-link link-button" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>;
}

export default function SharePanel({ id, links, people }: {
  id: string;
  links: { token: string; url: string }[];
  people: { userId: string; name: string; email: string }[];
}) {
  const [state, share, pending] = useActionState(shareWithUser, null);
  return (
    <section className="share-panel" aria-label="Share">
      <div className="range-line"><span>Anyone with a link can read the book</span></div>
      <ul className="share-list">
        {links.map(link => (
          <li key={link.token}>
            <input className="field share-url" value={link.url} readOnly aria-label="Share link" onFocus={event => event.target.select()} />
            <CopyButton text={link.url} />
            <form action={revokeLink.bind(null, id, link.token)}>
              <button className="text-link link-button">Revoke</button>
            </form>
          </li>
        ))}
      </ul>
      <form action={createLink.bind(null, id)}>
        <button className="btn">Create link</button>
      </form>

      <div className="range-line"><span>Share with a Literature account</span></div>
      <form action={share} className="share-invite">
        <input type="hidden" name="bookId" value={id} />
        <input className="field" type="email" name="email" placeholder="Email" aria-label="Email of the account" required />
        <button className="btn" disabled={pending}>Share</button>
      </form>
      {state?.error && <p className="error">{state.error}</p>}
      {state?.message && <p className="notice">{state.message}</p>}
      {people.length > 0 && (
        <ul className="rows">
          {people.map(person => (
            <li key={person.userId}>
              <span className="share-person">{person.name} <span className="small">{person.email}</span></span>
              <form action={removeShare.bind(null, id, person.userId)}>
                <button className="text-link link-button small">Remove</button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
