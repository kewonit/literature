'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { logout } from '@/app/login/actions';
import { squigglePath } from '@/lib/squiggle';

const PUBLIC_LINKS = [
  { href: '/', label: 'Index' },
  { href: '/method', label: 'Method' },
  { href: '/login', label: 'Log in' },
];

const USER_LINKS = [
  { href: '/', label: 'Index' },
  { href: '/new', label: 'New' },
  { href: '/library', label: 'Library' },
  { href: '/method', label: 'Method' },
];

// Pages that stand alone: the forms to get in and the public reader.
const isBare = (pathname: string) => pathname === '/login' || pathname === '/signup' || pathname.startsWith('/share/');

// `credits` is the balance label when someone is logged in.
export default function Nav({ credits }: { credits?: string }) {
  const pathname = usePathname();
  const section = `/${pathname.split('/')[1] || ''}`;
  const active = section === '/b' ? '/library' : section;
  const navRef = useRef<HTMLElement>(null);
  const [widths, setWidths] = useState<number[]>([]);
  const bare = isBare(pathname);
  const links = credits === undefined ? PUBLIC_LINKS : [...USER_LINKS, { href: '/credits', label: credits }];

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    let disposed = false;
    const measure = () => {
      if (!disposed) setWidths(Array.from(nav.querySelectorAll('a')).map(link => link.offsetWidth));
    };
    void document.fonts.ready.then(measure);
    const observer = new ResizeObserver(measure);
    observer.observe(nav);
    return () => { disposed = true; observer.disconnect(); };
  }, [bare, credits]);

  if (bare) return null;

  return (
    <nav ref={navRef} className={`site-nav${widths.length ? ' is-ready' : ''}`} aria-label="Site navigation">
      {links.map((link, index) => (
        <Link key={link.href} href={link.href} aria-current={active === link.href ? 'page' : undefined}>
          {link.label}
          <svg className="squiggle" width={widths[index] || 40} height="7" aria-hidden="true">
            <path d={squigglePath(widths[index] || 40, 7 + index * 13)} pathLength="1" />
          </svg>
        </Link>
      ))}
      {credits !== undefined && (
        <form action={logout}>
          <button>Log out</button>
        </form>
      )}
    </nav>
  );
}
