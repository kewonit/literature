import { NextResponse, type NextRequest } from 'next/server';

import { readSession, SESSION_COOKIE } from '@/lib/auth';

// Pages and APIs anyone may open. Everything else needs a signed session; the
// pages and routes behind it still load the user and check access themselves.
const PUBLIC = /^\/(?:(?:login|signup|method)\/?)?$|^\/(?:share|api\/share|api\/webhooks)\//;

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (PUBLIC.test(pathname) || readSession(request.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();
  if (pathname.startsWith('/api/')) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const login = new URL('/login', request.url);
  login.searchParams.set('next', pathname);
  return NextResponse.redirect(login);
}

export const config = {
  // Everything except Next's own files and static assets.
  matcher: ['/((?!_next/|__nextjs|icon\\.svg$|favicon\\.ico$|paper\\.webp$).*)'],
};
