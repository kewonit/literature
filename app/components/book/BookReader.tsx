'use client';

import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';

import { bookPages, contents, contentsPageCount, contentsPart, type PageSpec } from '@/lib/book/layout';
import { escalation } from '@/lib/math/escalation';
import BookCover, { hash, paletteOf, ridges } from './BookCover';
import FlipBook, { type FlipHandle } from './FlipBook';
import { BOARD_MS, TURN_EASE } from './turnMotion';

type ReaderChapter = { index: number; title: string; text: string };

const MAX_PAGE = 440;
// Page geometry as fractions of the page width: the inner margin is wider, as in print.
const MARGIN = { inner: 0.13, outer: 0.1, top: 0.12, bottom: 0.15 };

const ORNAMENT = Array.from({ length: 41 }, (_, i) => `${i ? 'L' : 'M'}${(i * 1.2).toFixed(1)} ${(10 - escalation(i / 40) * 9).toFixed(1)}`).join(' ');

function Ornament() {
  return <svg className="ornament" viewBox="0 0 48 11" aria-hidden="true"><path d={ORNAMENT} /></svg>;
}

// *emphasis* becomes italics and single line breaks stay, as in the address on an envelope.
function inline(paragraph: string) {
  return paragraph.split('\n').map((line, n) => (
    <Fragment key={n}>
      {n > 0 && <br />}
      {line.split(/(\*[^*]+\*)/).map((part, i) => (/^\*[^*]+\*$/.test(part) ? <em key={i}>{part.slice(1, -1)}</em> : part))}
    </Fragment>
  ));
}

function ChapterBody({ chapter }: { chapter: ReaderChapter }) {
  return (
    <section className="book-chapter" data-chapter={chapter.index}>
      <header>
        <span>Chapter {chapter.index}</span>
        <Ornament />
        <h3>{chapter.title}</h3>
      </header>
      {chapter.text.split(/\n{2,}/).map((paragraph, i) => <p key={i}>{inline(paragraph)}</p>)}
    </section>
  );
}

function Endpaper({ seed, chapters }: { seed: string; chapters: number }) {
  return (
    <div className="endpaper">
      <svg viewBox="0 0 200 300" preserveAspectRatio="none" aria-hidden="true">
        {[0, 1, 2].flatMap(band => ridges(hash(seed) + band * 7, chapters, 10).map((d, i) => (
          <path key={`${band}-${i}`} d={d} transform={`translate(0 ${band * 100 - 150})`} fill="none" stroke={paletteOf(seed).line} strokeWidth="0.45" opacity="0.22" />
        )))}
      </svg>
    </div>
  );
}

export default function BookReader({ id, title, genre, logline, score, image, chapters }: {
  id: string;
  title: string;
  genre?: string;
  logline?: string;
  score?: number;
  image?: string;
  chapters: ReaderChapter[];
}) {
  const readerRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLSpanElement>(null);
  const templatesRef = useRef<HTMLDivElement>(null);
  const flipRef = useRef<FlipHandle>(null);
  const [layout, setLayout] = useState({ width: MAX_PAGE, portrait: false });
  const [flow, setFlow] = useState({ starts: [] as number[], body: 0 });
  const [current, setCurrent] = useState(0);
  const [moving, setMoving] = useState(false);
  // Which way the current turn goes, so the case can follow the cover.
  const [direction, setDirection] = useState<1 | -1>(1);

  const { width, portrait } = layout;
  const height = Math.round(width * 1.5);

  const measure = useCallback(() => {
    const reader = readerRef.current;
    const box = measureRef.current;
    if (!reader || !box) return;
    const available = reader.clientWidth;
    // Leave room for the case and the page edges around a two-page spread.
    const two = available >= 2 * 300 + 48;
    // The whole spread fits on screen: the page height stays inside the window.
    const tall = (window.innerHeight - 210) / 1.5;
    const next = Math.floor(Math.max(240, Math.min(MAX_PAGE, tall, two ? (available - 48) / 2 : available - 24)));
    setLayout(current => (current.width === next && current.portrait === !two ? current : { width: next, portrait: !two }));
    const origin = box.getBoundingClientRect().left;
    const columnOf = (element: Element | null) => (element ? Math.floor((element.getBoundingClientRect().left - origin) / next + 0.01) : 0);
    const starts = Array.from(box.querySelectorAll('[data-chapter]')).map(columnOf);
    const body = columnOf(endRef.current) + 1;
    setFlow(current => (current.body === body && current.starts.join() === starts.join() ? current : { starts, body }));
  }, []);

  useLayoutEffect(() => {
    measure();
    const observer = new ResizeObserver(measure);
    if (readerRef.current) observer.observe(readerRef.current);
    window.addEventListener('resize', measure);
    void document.fonts.ready.then(measure);
    return () => { observer.disconnect(); window.removeEventListener('resize', measure); };
  }, [measure, chapters.length, width]);

  const pages = useMemo(() => (flow.body ? bookPages(flow.starts, flow.body) : []), [flow]);
  const entries = useMemo(() => contents(pages), [pages]);
  const lastFolio = pages.findLast(page => page.folio !== undefined)?.folio ?? 0;

  const fill = useCallback((element: HTMLElement, page: PageSpec) => {
    const inner = document.createElement('div');
    inner.className = 'page-inner';
    if (page.kind === 'chapter') {
      const chapter = chapters[page.chapter!];
      const source = measureRef.current?.querySelector(`[data-chapter="${chapter.index}"]`);
      if (source) {
        const column = document.createElement('div');
        column.className = 'flow';
        column.style.transform = `translateX(${-(page.offset ?? 0) * width}px)`;
        column.appendChild(source.cloneNode(true));
        inner.appendChild(column);
      }
      if (!page.opener) {
        const folio = document.createElement('div');
        folio.className = 'folio';
        folio.textContent = String(page.folio);
        inner.append(folio);
      }
    } else {
      const key = page.part === undefined ? page.kind : `${page.kind}-${page.part}`;
      const template = templatesRef.current?.querySelector(`[data-template="${key}"]`);
      template?.childNodes.forEach(node => inner.appendChild(node.cloneNode(true)));
    }
    element.appendChild(inner);
  }, [chapters, width]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && /input|textarea/i.test(event.target.tagName)) return;
      if (event.key === 'ArrowRight') { setDirection(1); flipRef.current?.next(); }
      if (event.key === 'ArrowLeft') { setDirection(-1); flipRef.current?.prev(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const last = Math.max(pages.length - 1, 0);
  const closedFront = !portrait && current === 0 && !moving;
  const closedBack = !portrait && current >= last && last > 0 && !moving;
  const open = !closedFront && !closedBack;
  // While a cover swings, only the board under the still pages exists: the other
  // board is the cover itself, so that side shows bare table until it lands.
  const frontCover = moving && ((current === 0 && direction === 1) || (current === 1 && direction === -1));
  const backCover = moving && ((current === last - 2 && direction === 1) || (current === last && direction === -1));
  // A closing book slides back to the middle while its cover swings, as it slides
  // out of the middle while the cover opens, so the spine and the board move as one.
  const centredFront = closedFront || (!portrait && frontCover && direction === -1);
  const centredBack = closedBack || (!portrait && backCover && direction === 1);
  // A closed book keeps its case under the cover alone, so the case fades out there
  // instead of flashing across the empty side for a moment.
  const caseRight = !portrait && (frontCover || closedFront);
  const caseLeft = !portrait && (backCover || closedBack);
  // The page block thickens with length; read pages move from the right stack to the left.
  const thickness = Math.min(14, Math.max(5, pages.length / 6));
  const progress = last ? current / last : 0;
  const visible = (portrait ? [current] : [current, current + 1]).map(index => pages[index]?.folio).filter(folio => folio !== undefined);
  const palette = paletteOf(id);

  const vars = {
    '--page-w': `${width}px`,
    '--page-h': `${height}px`,
    '--mi': `${width * MARGIN.inner}px`,
    '--mo': `${width * MARGIN.outer}px`,
    '--mt': `${width * MARGIN.top}px`,
    '--mb': `${width * MARGIN.bottom}px`,
    '--fs': `${(12.6 * width / MAX_PAGE).toFixed(2)}px`,
    '--board': palette.bg,
    // The book slides to the centre while its cover swings, on the cover's own timing.
    '--board-ms': `${BOARD_MS}ms`,
    '--turn-ease': `cubic-bezier(${TURN_EASE.join(', ')})`,
  } as CSSProperties;

  return (
    <div ref={readerRef} className="reader" style={vars}>
      <div className="measure-host" aria-hidden="true">
        <div className="print-title">
          <h2>{title}</h2>
          <p>Literature</p>
        </div>
        <div ref={measureRef} className="flow">
          {chapters.map(chapter => <ChapterBody key={chapter.index} chapter={chapter} />)}
          <span ref={endRef} />
        </div>
      </div>

      <div ref={templatesRef} hidden>
        <div data-template="cover"><BookCover size="page" title={title} seed={id} chapters={chapters.length} image={image} /></div>
        <div data-template="endpaper"><Endpaper seed={id} chapters={chapters.length} /></div>
        <div data-template="half"><div className="matter half-title"><p>{title}</p></div></div>
        <div data-template="blank" />
        <div data-template="title">
          <div className="matter title-leaf">
            <h2>{title}</h2>
            <Ornament />
            {genre && <p className="genre">{genre}</p>}
            <p className="imprint">Literature</p>
          </div>
        </div>
        <div data-template="copyright">
          <div className="matter copyright">
            <p>{title}</p>
            <p>First edition, 2026.</p>
            <p>Written with Literature, a system that writes books with large language models.</p>
            <p>Set in Literata.</p>
            {score !== undefined && <p>Literature score 𝓛 = {score.toFixed(2)}</p>}
          </div>
        </div>
        {Array.from({ length: contentsPageCount(entries.length) }, (_, part) => (
          <div key={part} data-template={`contents-${part}`}>
            <div className={`matter contents-leaf${part ? ' contents-more' : ''}`}>
              {part === 0 && <h3>Contents</h3>}
              <ol>
                {contentsPart(entries, part).map(entry => (
                  <li key={entry.index}>
                    <button type="button" data-goto={entry.index}>
                      <span className="n">{chapters[entry.chapter].index}</span>
                      <span className="t">{chapters[entry.chapter].title}</span>
                      <span className="dots" />
                      <span className="f">{entry.folio}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        ))}
        <div data-template="colophon">
          <div className="matter colophon">
            <Ornament />
            <p>Literature set this book in Literata and made its pages in the browser.</p>
          </div>
        </div>
        <div data-template="back">
          <div className="back-cover">
            {logline && <p className="blurb">{logline}</p>}
            <p className="imprint">Literature</p>
          </div>
        </div>
      </div>

      <div
        className={`book-stage${centredFront ? ' is-closed-front' : ''}${centredBack ? ' is-closed-back' : ''}${open ? ' is-open' : ''}${portrait ? ' is-portrait' : ''}${(current === 0 || current >= last) && !moving ? ' is-closed' : ''}${caseRight ? ' case-right' : ''}${caseLeft ? ' case-left' : ''}`}
        onPointerDown={event => {
          const box = event.currentTarget.getBoundingClientRect();
          setDirection(event.clientX > box.left + box.width / 2 ? 1 : -1);
        }}
        style={{ width: portrait ? width : width * 2, height }}
        onClick={event => {
          const target = (event.target as HTMLElement).closest<HTMLElement>('[data-goto]');
          if (target) {
            const index = Number(target.dataset.goto);
            setDirection(index > current ? 1 : -1);
            flipRef.current?.go(index);
          }
        }}
      >
        <div className="case" aria-hidden="true" />
        <div className="page-edge page-edge-left" aria-hidden="true" style={{ width: Math.round(thickness * progress) }} />
        <div className="page-edge page-edge-right" aria-hidden="true" style={{ width: Math.round(thickness * (1 - progress)) }} />
        <span className="ribbon" aria-hidden="true" />
        {pages.length > 0 && (
          <FlipBook
            ref={flipRef}
            pages={pages}
            width={width}
            height={height}
            portrait={portrait}
            start={0}
            fill={fill}
            onFlip={setCurrent}
            // Only a turn moves the book. A corner peeled under a hovering pointer
            // ('fold_corner') does not: sliding the book then pulls the corner out from
            // under the pointer, the peel ends, the book slides back, and it flickers.
            onState={state => setMoving(state === 'flipping' || state === 'user_fold')}
          />
        )}
      </div>

      <div className="reader-nav">
        <button type="button" className="shelf-btn" aria-label="Previous page" disabled={current === 0} onClick={() => { setDirection(-1); flipRef.current?.prev(); }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m14 7-5 5 5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <span className="math-value">{visible.length ? `${visible.join('-')} / ${lastFolio}` : `${lastFolio} pages`}</span>
        <button type="button" className="shelf-btn" aria-label="Next page" disabled={current >= last} onClick={() => { setDirection(1); flipRef.current?.next(); }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m10 7 5 5-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </div>
    </div>
  );
}
