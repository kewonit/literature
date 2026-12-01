import { chapterTargets, escalation } from '@/lib/math/escalation';

// Light boards only: white, cream or bone cloth with ink type and one line colour.
const PALETTES = [
  { bg: '#fbfaf7', line: '#6b46c1' },
  { bg: '#f6f2ea', line: '#6b46c1' },
  { bg: '#efe9dd', line: '#6b46c1' },
  { bg: '#fbfaf7', line: '#1d1b22' },
  { bg: '#f6f2ea', line: '#a0522d' },
  { bg: '#fbfaf7', line: '#3d5a80' },
  { bg: '#f3f1ea', line: '#5f7a61' },
];

export const INK = '#1d1b22';

export function hash(value: string) {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function paletteOf(seed: string) {
  return PALETTES[hash(seed) % PALETTES.length];
}

// Ridge lines of the book's own escalation curve, each wave shifted and damped.
export function ridges(seed: number, chapters: number, count = 16) {
  const targets = chapterTargets(chapters);
  const paths: string[] = [];
  for (let j = 0; j < count; j++) {
    const shift = ((seed >> (j % 24)) & 7) / 60;
    const amp = 46 - j * 1.6;
    const base = 210 + j * 11;
    const points = Array.from({ length: 61 }, (_, i) => {
      const tau = i / 60;
      const k = Math.min(chapters - 1, Math.floor(tau * chapters));
      const lift = escalation(Math.min(1, tau + shift)) * 0.7 + targets[k] * 0.3;
      return `${i ? 'L' : 'M'}${(tau * 200).toFixed(1)} ${(base - lift * amp).toFixed(1)}`;
    });
    paths.push(points.join(' '));
  }
  return paths;
}

export default function BookCover({ title, seed, chapters = 11, image, size = 'large' }: {
  title: string;
  seed: string;
  chapters?: number;
  image?: string;
  size?: 'large' | 'small' | 'page';
}) {
  const h = hash(seed);
  const palette = paletteOf(seed);
  return (
    <div className={`cover cover-${size}${image ? ' cover-plate' : ''}`} style={{ background: palette.bg, color: INK }}>
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="cover-art" src={image} alt="" />
      ) : (
        <svg viewBox="0 0 200 300" preserveAspectRatio="none" aria-hidden="true">
          {ridges(h, chapters).map((d, i) => (
            <path key={i} d={d} pathLength={1} fill={palette.bg} stroke={palette.line} strokeWidth="0.7" opacity={0.28 + i * 0.035} />
          ))}
        </svg>
      )}
      <div className="cover-title">{title}</div>
      <div className="cover-imprint">Literature</div>
    </div>
  );
}
