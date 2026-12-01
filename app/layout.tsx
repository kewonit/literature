import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Literata } from 'next/font/google';
import localFont from 'next/font/local';

import Header from './components/Header';
import './globals.css';

const instrument = localFont({
  src: [{ path: './fonts/instrument-sans-variable.woff2', weight: '400 700', style: 'normal' }],
  variable: '--font-instrument',
  display: 'swap',
});

const fragment = localFont({
  src: './fonts/fragment-mono.woff2',
  weight: '400',
  variable: '--font-fragment',
  display: 'swap',
});

const math = localFont({
  src: './fonts/stix-two-math.woff2',
  weight: '400',
  variable: '--font-math',
  display: 'swap',
});

// Book text and covers only; the interface stays in Instrument Sans.
const book = Literata({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  axes: ['opsz'],
  variable: '--font-book',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Literature',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#fafaf9',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${instrument.variable} ${fragment.variable} ${math.variable} ${book.variable}`}>
      <body>
        <Header />
        {children}
      </body>
    </html>
  );
}
