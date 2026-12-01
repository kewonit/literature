import { headers } from 'next/headers';

// APP_URL when set, since behind a reverse proxy the Host header may be internal;
// otherwise the origin the request came in on.
export async function appUrl() {
  const configured = process.env.APP_URL?.trim().replace(/\/+$/, '');
  if (configured) return configured;
  const request = await headers();
  const host = request.get('x-forwarded-host') ?? request.get('host') ?? 'localhost:3000';
  const local = /^(localhost|127\.|\[::1\])/.test(host);
  return `${request.get('x-forwarded-proto') ?? (local ? 'http' : 'https')}://${host}`;
}

// The visitor's address for rate limits. Behind Cloudflare it arrives in
// cf-connecting-ip; locally there is no proxy, so every request counts as one.
export async function clientIp() {
  const request = await headers();
  return request.get('cf-connecting-ip')?.trim()
    || request.get('x-forwarded-for')?.split(',')[0]?.trim()
    || request.get('x-real-ip')?.trim()
    || 'local';
}

// Only same-site paths, so a crafted link cannot send a fresh session elsewhere.
export function safeNext(next: unknown, fallback = '/new') {
  return typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? next : fallback;
}
