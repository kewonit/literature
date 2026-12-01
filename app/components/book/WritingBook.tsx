'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type CSSProperties } from 'react';

import type { Feed } from '@/lib/book/feed';
import type { JobStatus } from '@/lib/db/schema';

// The book being written while the worker generates it. Its newest material flows up
// through the open book as one vertical stream: paragraphs rise faintly from below the
// book, turn to ink as they cross the pages, and fade out above it. Each column exists
// twice, a faint copy behind the book and a sharp copy clipped to the page, moved together
// so they read as one stream. React owns the frame; one animation loop owns the stream.

type Snapshot = { status: JobStatus; step: string | null; progress: number; feed?: Feed };
type Item = { mark: [string, string] } | { text: string } | { gap: number };
type Column = { strip: HTMLElement; ghost: HTMLElement; ghostStrip: HTMLElement; top: number; active: boolean };

// Pixels per second; slow enough to read a line as it passes.
const SPEED = 15;
const POLL_MS = 1500;

const LABELS: Record<Feed['stage'], (feed: Feed) => string> = {
  idea: () => 'The idea',
  bible: () => 'Story bible',
  outline: () => 'Outline',
  chapter: feed => `Chapter ${feed.chapter}`,
};

// The page shows the newest finished material; the caption names what is being written now.
const caption = (feed: Feed | undefined, step: string | null) => {
  if (feed?.stage === 'chapter' && feed.chapters) return feed.chapter >= feed.chapters ? 'Finishing' : `Writing chapter ${feed.chapter + 1} of ${feed.chapters}`;
  if (feed?.stage === 'outline') return 'Writing chapter 1';
  if (feed?.stage === 'bible') return 'Planning the outline';
  return step === 'Plan' || !step ? 'Planning the story' : step;
};

function render(item: Item) {
  const el = document.createElement('p');
  if ('mark' in item) {
    el.className = 'writing-mark';
    const label = document.createElement('span');
    const heading = document.createElement('span');
    label.textContent = item.mark[0];
    heading.textContent = item.mark[1];
    el.append(label, heading);
  } else if ('gap' in item) {
    // A wide gap is plain paper; a narrow one carries a dot between passes.
    el.className = 'writing-gap';
    if (item.gap) el.style.cssText = `height: ${item.gap}px; padding: 0`;
    else el.textContent = '·';
  } else {
    el.textContent = item.text;
  }
  return el;
}

export default function WritingBook({ id, initial, demo }: {
  id?: string;
  initial: Snapshot;
  demo?: { feeds: Feed[]; every: number };
}) {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState(initial);
  const rootRef = useRef<HTMLElement>(null);
  const bookRef = useRef<HTMLDivElement>(null);
  const ghostsRef = useRef<HTMLDivElement>(null);
  const feedRef = useRef<(feed: Feed) => void>(() => {});

  // Polling (or the demo clock) feeds new material and progress into the scene.
  useEffect(() => {
    if (demo) {
      let i = 0;
      const timer = setInterval(() => {
        i = (i + 1) % demo.feeds.length;
        feedRef.current(demo.feeds[i]);
        setSnapshot(current => ({ ...current, feed: demo.feeds[i], progress: (i + 1) / demo.feeds.length }));
      }, demo.every);
      return () => clearInterval(timer);
    }
    if (!id) return;
    let stopped = false;
    const timer = setInterval(async () => {
      const response = await fetch(`/api/jobs/${id}`, { cache: 'no-store' }).catch(() => null);
      if (!response?.ok || stopped) return;
      const next: Snapshot = await response.json();
      setSnapshot(current => ({ ...next, feed: next.feed ?? current.feed }));
      if (next.feed) feedRef.current(next.feed);
      // The page swaps to the reader, or to the retry form, once the worker stops.
      if (next.status === 'done' || next.status === 'failed') {
        stopped = true;
        clearInterval(timer);
        router.refresh();
      }
    }, POLL_MS);
    return () => { stopped = true; clearInterval(timer); };
  }, [demo, id, router]);

  // The stream.
  useEffect(() => {
    const root = rootRef.current;
    const book = bookRef.current;
    const ghosts = ghostsRef.current;
    if (!root || !book || !ghosts) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const strips = [...root.querySelectorAll<HTMLElement>('.writing-col > .writing-strip')];
    const ghostCols = [...ghosts.querySelectorAll<HTMLElement>('.writing-ghost')];
    const columns: Column[] = strips.map((strip, i) => ({ strip, ghost: ghostCols[i], ghostStrip: ghostCols[i].firstElementChild as HTMLElement, top: 0, active: true }));

    let version = '';
    let source: Item[] = [];
    let queue: Item[] = [];
    // Height of the page column, and the room above and below the book for the faint copy.
    const room = { page: 0, above: 0, below: 0 };

    const append = (column: Column) => {
      // Once the newest material has passed, it comes round again until more arrives.
      // Short material, such as the idea alone, passes with paper around it.
      if (!queue.length) {
        const text = source.flatMap(item => ('text' in item ? [item] : []));
        const short = text.reduce((sum, item) => sum + item.text.length, 0) < 700;
        queue = [{ gap: short ? Math.round(room.page * 0.45) : 0 }, ...text];
      }
      const item = queue.shift();
      if (!item) return false;
      const el = render(item);
      column.strip.append(el);
      column.ghostStrip.append(el.cloneNode(true));
      return true;
    };

    const place = (column: Column) => {
      const y = `translate3d(0, ${column.top.toFixed(2)}px, 0)`;
      column.strip.style.transform = y;
      column.ghostStrip.style.transform = y;
    };

    const measure = () => {
      room.page = strips[strips.length - 1].parentElement!.clientHeight;
      room.above = book.offsetTop;
      room.below = root.clientHeight - book.offsetTop - book.offsetHeight;
      ghosts.style.top = `${-room.above}px`;
      ghosts.style.bottom = `${-room.below}px`;
      ghosts.style.setProperty('--above', `${room.above}px`);
      ghosts.style.setProperty('--below', `${room.below}px`);
      // Each faint column sits exactly over its page column.
      for (const column of columns) {
        const col = column.strip.parentElement!;
        const page = col.parentElement!;
        column.active = col.clientWidth > 0;
        column.ghost.hidden = !column.active;
        column.ghost.style.left = `${page.offsetLeft + col.offsetLeft}px`;
        column.ghost.style.width = `${col.clientWidth}px`;
        column.ghost.style.top = `${room.above + page.offsetTop + col.offsetTop}px`;
      }
    };

    // Move every column up, drop what has left the view above the book, and add what is
    // needed below it before it comes into view.
    const flow = (dt: number) => {
      // A hidden or detached view has no layout to fill: every column would measure 0 px
      // and take paragraphs forever.
      if (!root.isConnected || !root.offsetHeight) return;
      for (const column of columns) {
        if (!column.active || !column.strip.parentElement!.clientWidth) continue;
        column.top -= SPEED * dt;
        let first = column.strip.firstElementChild as HTMLElement | null;
        while (first && column.top + first.offsetTop + first.offsetHeight < -room.above) {
          column.top += first.offsetHeight;
          first.remove();
          column.ghostStrip.firstElementChild?.remove();
          first = column.strip.firstElementChild as HTMLElement | null;
        }
        // Capped per frame as a second guard against a column that never fills.
        for (let added = 0; added < 12 && column.top + column.strip.offsetHeight < room.page + room.below + 40; added++) {
          if (!append(column)) break;
        }
        place(column);
      }
    };

    const restart = () => {
      for (const column of columns) {
        column.strip.replaceChildren();
        column.ghostStrip.replaceChildren();
        column.top = room.page * 0.08;
      }
      flow(0);
    };

    // New material comes up next, below what is already flowing.
    const accept = (feed: Feed) => {
      if (feed.version === version) return;
      const first = !version;
      version = feed.version;
      source = [{ mark: [LABELS[feed.stage](feed), feed.heading] }, ...feed.paragraphs.map(text => ({ text }))];
      queue = [...source];
      // Without motion the pages simply show the new material.
      if (first || reduced) restart();
    };

    measure();
    feedRef.current = accept;
    if (initial.feed) accept(initial.feed);

    const resize = new ResizeObserver(() => {
      measure();
      flow(0);
    });
    resize.observe(root);

    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      flow(Math.min(0.1, (now - last) / 1000));
      last = now;
      frame = requestAnimationFrame(tick);
    };
    // Nothing runs while the tab is hidden.
    const onVisibility = () => {
      cancelAnimationFrame(frame);
      if (!document.hidden && !reduced) { last = performance.now(); frame = requestAnimationFrame(tick); }
    };
    document.addEventListener('visibilitychange', onVisibility);
    if (!reduced) frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      feedRef.current = () => {};
      for (const column of columns) {
        column.strip.replaceChildren();
        column.ghostStrip.replaceChildren();
      }
    };
    // The stream is built once; new material reaches it through feedRef.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const progress = Math.min(1, Math.max(0, snapshot.progress));
  const vars = { '--done': progress } as CSSProperties;

  return (
    <section ref={rootRef} className="writing" style={vars} aria-label="The book being written">
      <div ref={bookRef} className="writing-book">
        <div ref={ghostsRef} className="writing-ghosts" aria-hidden="true">
          <div className="writing-ghost"><div className="writing-strip" /></div>
          <div className="writing-ghost"><div className="writing-strip" /></div>
        </div>
        <div className="writing-case" />
        <i className="writing-edge writing-edge-left" />
        <i className="writing-edge writing-edge-right" />
        <div className="writing-page writing-left" aria-hidden="true">
          <div className="writing-col"><div className="writing-strip" /></div>
          <i className="writing-wet" />
        </div>
        <div className="writing-page writing-right" aria-hidden="true">
          <div className="writing-col"><div className="writing-strip" /></div>
          <i className="writing-wet" />
        </div>
        <i className="writing-gutter" />
        <i className="writing-ribbon" />
      </div>
      <p className="writing-caption" role="status">
        {caption(snapshot.feed, snapshot.step)} · <span className="math-value">{Math.round(progress * 100)}%</span>
      </p>
    </section>
  );
}
