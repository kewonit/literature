'use client';

import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import type { FlipState, PageFlip } from 'page-flip/dist/js/page-flip.module.js';

import type { PageSpec } from '@/lib/book/layout';
import { PAGE_MS, shapeTurns } from './turnMotion';

export type FlipHandle = { next: () => void; prev: () => void; go: (index: number) => void };

// Pages near the reader carry content; the rest stay blank paper to keep the DOM small.
const AHEAD = 6;
const BEHIND = 4;

// StPageFlip moves the page elements it is given into its own block, so React
// owns only an empty wrapper. Pages are built and filled here, outside React.
export default function FlipBook({ pages, width, height, portrait, start, fill, onFlip, onState, ref }: {
  pages: PageSpec[];
  width: number;
  height: number;
  portrait: boolean;
  start: number;
  fill: (element: HTMLElement, page: PageSpec) => void;
  onFlip: (index: number) => void;
  onState: (state: FlipState) => void;
  ref: Ref<FlipHandle>;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const bookRef = useRef<PageFlip | null>(null);
  // The page in view survives a rebuild (resize or new chapters) without restarting the book.
  const currentRef = useRef(start);
  const callbacks = useRef({ fill, onFlip, onState });
  useEffect(() => { callbacks.current = { fill, onFlip, onState }; });

  useImperativeHandle(ref, () => ({
    next: () => bookRef.current?.flipNext('bottom'),
    prev: () => bookRef.current?.flipPrev('bottom'),
    go: index => bookRef.current?.flip(index, 'bottom'),
  }), []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !pages.length) return;
    let disposed = false;
    let book: PageFlip | null = null;
    const root = document.createElement('div');
    root.className = 'flipbook';
    host.appendChild(root);

    const elements = pages.map(page => {
      const element = document.createElement('div');
      element.className = `bk-page bk-page--${page.side} bk-page--${page.kind}${page.opener ? ' bk-page--opener' : ''}`;
      if (page.hard) element.dataset.density = 'hard';
      return element;
    });

    const around = (index: number) => {
      elements.forEach((element, i) => {
        const near = i >= index - BEHIND && i <= index + AHEAD;
        if (near && !element.dataset.filled) {
          element.dataset.filled = '1';
          callbacks.current.fill(element, pages[i]);
        } else if (!near && element.dataset.filled) {
          delete element.dataset.filled;
          element.replaceChildren();
        }
      });
    };

    const startAt = Math.min(currentRef.current, pages.length - 1);
    around(startAt);

    void import('page-flip/dist/js/page-flip.module.js').then(({ PageFlip }) => {
      if (disposed) return;
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      book = new PageFlip(root, {
        width,
        height,
        size: 'fixed',
        maxWidth: width,
        autoSize: true,
        showCover: true,
        usePortrait: true,
        drawShadow: true,
        // Paper has weight: the shadow a lifted page casts, and the shade in its fold, are visible.
        maxShadowOpacity: 0.4,
        flippingTime: reduced ? 150 : PAGE_MS,
        mobileScrollSupport: false,
        showPageCorners: true,
        startPage: startAt,
      });
      book.on('flip', event => {
        currentRef.current = event.data;
        around(event.data);
        callbacks.current.onFlip(event.data);
      });
      book.on('changeState', event => {
        // Fill ahead as soon as a fold starts so the next pages are never blank.
        if (event.data !== 'read' && book) around(book.getCurrentPageIndex());
        callbacks.current.onState(event.data);
      });
      book.loadFromHTML(elements);
      // The library builds its renderer and flip controller while loading the pages.
      shapeTurns(book, root, { reduced });
      bookRef.current = book;
      callbacks.current.onFlip(startAt);
    });

    return () => {
      disposed = true;
      bookRef.current = null;
      if (book) book.destroy();
      else root.remove();
    };
  }, [pages, width, height, portrait]);

  return <div ref={hostRef} className="flipbook-host" style={{ width: portrait ? width : width * 2, height }} />;
}
