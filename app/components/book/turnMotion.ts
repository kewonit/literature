import type { PageFlip } from 'page-flip/dist/js/page-flip.module.js';

// StPageFlip moves the corner of a leaf along a straight line at a constant
// speed, which reads as a sheet of card sliding across the table. A page that a
// hand turns lifts off, rises in an arc, crosses quickly and settles; a board
// (the cover) is heavier and slower. This keeps the library's own path and
// geometry and only re-times it and lifts it.

/** A full turn of a paper page. */
export const PAGE_MS = 760;
/** A full turn of a board: the front or the back cover. The book slides to the centre in the same time. */
export const BOARD_MS = 1050;
/** One curve for every full turn: a short lift, a quick crossing, a long soft landing. It moves
 * within the first frames, so a click never seems to wait (a symmetric ease-in-out sat still for
 * the first fifth of the turn). */
export const TURN_EASE = [0.33, 0.12, 0.22, 1] as const;
// A page let go after a drag already moves: it only settles.
const SETTLE_EASE = [0.25, 1, 0.5, 1] as const;
// How far the corner rises at the middle of a turn, as a share of the page height. More than
// this tilts the whole leaf so its top edge pokes out above the book.
const LIFT = 0.06;

type Point = { x: number; y: number };
type Frame = () => void;

// The parts of the library this touches. They are internals, but the pinned
// build (page-flip@2.0.7) keeps their names.
type Flip = {
  do(point: Point): void;
  flip(point: Point): void;
  getState(): string;
  getCalculation(): { getFlippingProgress(): number; getCorner(): 'top' | 'bottom' } | null;
  flippingPage: { getDrawingDensity(): 'hard' | 'soft' } | null;
};
type Render = {
  startAnimation(frames: Frame[], duration: number, onEnd: () => void): void;
  getRect(): { top: number; height: number; pageWidth: number };
};

/** A CSS cubic-bezier timing curve as a function of progress, 0 to 1. */
export function bezier(x1: number, y1: number, x2: number, y2: number) {
  const at = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let low = 0;
    let high = 1;
    for (let i = 0; i < 24; i++) {
      const mid = (low + high) / 2;
      if (at(x1, x2, mid) < x) low = mid;
      else high = mid;
    }
    return at(y1, y2, (low + high) / 2);
  };
}

/**
 * Re-time every turn of `book`. `root` is the element the book was built in;
 * while a board turns it carries `--upright` (0 lying flat, 1 on its edge), which
 * the stylesheet uses to shade the board and the pages beneath it.
 */
export function shapeTurns(book: PageFlip, root: HTMLElement, { reduced = false } = {}) {
  const internals = book as unknown as { getFlipController?(): Flip | undefined; getRender?(): Render | undefined };
  const flip = internals.getFlipController?.();
  const render = internals.getRender?.();
  // Without the parts this expects, the book keeps the library's own motion.
  if (typeof flip?.do !== 'function' || typeof flip.flip !== 'function' || typeof render?.startAnimation !== 'function') return;
  const step = flip.do;
  const flipFrom = flip.flip.bind(flip);
  const startAnimation = render.startAnimation.bind(render);

  // A click turns the page from its bottom corner, as a reader does. A corner
  // already peeled under the pointer is turned from where it is.
  flip.flip = point => {
    if (flip.getState() !== 'read') return flipFrom(point);
    const rect = render.getRect();
    flipFrom({ x: point.x, y: rect.top + rect.height - 2 });
  };

  if (reduced) return;
  const turnEase = bezier(...TURN_EASE);
  const settleEase = bezier(...SETTLE_EASE);

  const upright = (value: number) => root.style.setProperty('--upright', value.toFixed(3));
  const light = () => {
    const progress = flip.getCalculation()?.getFlippingProgress() ?? 0;
    upright(1 - Math.abs(Math.cos((Math.PI * progress) / 100)));
  };

  // The library's frames, re-timed and lifted; null to play them as they are.
  const shape = (frames: Frame[], duration: number) => {
    // Read the path the library planned, without drawing any of it.
    const path: Point[] = [];
    flip.do = point => { path.push(point); };
    try {
      frames.forEach(frame => frame());
    } finally {
      delete (flip as Partial<Flip>).do;
    }
    if (path.length < 2 || path.length !== frames.length) return null;

    const rect = render.getRect();
    const last = path[path.length - 1];
    // A whole turn crosses more than a page; a page let go after a drag does not.
    const whole = Math.abs(last.x - path[0].x) > rect.pageWidth;
    const board = flip.flippingPage?.getDrawingDensity() === 'hard';
    const time = whole ? (board ? BOARD_MS : PAGE_MS) : Math.max(220, duration * 1.2);
    const ease = whole ? turnEase : settleEase;
    // Paper bows up as it is lifted; a board stays flat. Page y grows downwards.
    const rise = whole && !board ? LIFT * rect.height * (flip.getCalculation()?.getCorner() === 'top' ? 1 : -1) : 0;
    const draw = (point: Point) => {
      step.call(flip, point);
      if (board) light();
    };

    const count = Math.max(2, Math.round(time / 16));
    const shaped: Frame[] = [];
    for (let i = 0; i < count - 1; i++) {
      const t = ease(i / (count - 1));
      const at = t * (path.length - 1);
      const from = path[Math.floor(at)];
      const to = path[Math.min(path.length - 1, Math.floor(at) + 1)];
      const part = at - Math.floor(at);
      const point = { x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part + rise * Math.sin(Math.PI * t) };
      shaped.push(() => draw(point));
    }
    // The last frame lands exactly where the library meant it to, so the page count moves on as before.
    shaped.push(() => draw(last));
    return { frames: shaped, time, board };
  };

  render.startAnimation = (frames, duration, onEnd) => {
    // Only turns are re-timed: a click or key ('flipping') and a page let go after a
    // drag ('user_fold'). The corner peel under a hovering pointer keeps the library's
    // own brief motion; stretched, it would lag behind the pointer and then snap to it.
    const state = flip.getState();
    if (state !== 'flipping' && state !== 'user_fold') return startAnimation(frames, duration, onEnd);
    let shaped: ReturnType<typeof shape> = null;
    try {
      shaped = shape(frames, duration);
    } catch {
      // A turn that cannot be shaped still turns, the library's way.
    }
    if (!shaped) return startAnimation(frames, duration, onEnd);
    const { board } = shaped;
    startAnimation(shaped.frames, shaped.time, () => {
      onEnd();
      if (board) upright(0);
    });
  };
}
