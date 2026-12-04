// Writes public/paper.png: a seamless tile of uncoated book paper, drawn as a
// layer that the page multiplies over its own colour, so it suits any stock.
// White leaves the page as it is; darker pixels darken it. It has four parts, as
// in real paper: the cloudy formation of the pulp, short fibres that mostly run
// along the machine direction, fine grain, and a few rare specks. Fixed seed,
// so the tile is the same on every run.
// Usage: pnpm exec tsx scripts/paper-texture.ts [size]   (then: cwebp -q 80 public/paper.png -o public/paper.webp)
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { crc32, deflateSync } from 'node:zlib';

const N = Number(process.argv[2] ?? 1024);

// Mulberry32: a small seeded generator.
let seed = 0x5eed1234;
function random() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const gauss = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
const wrap = (i: number) => ((i % N) + N) % N;

// Periodic value noise: a lattice of `cells` per side that wraps, smoothly interpolated.
function valueNoise(cells: number) {
  const lattice = Float32Array.from({ length: cells * cells }, () => random() * 2 - 1);
  const out = new Float32Array(N * N);
  const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  for (let y = 0; y < N; y++) {
    const gy = (y / N) * cells, y0 = Math.floor(gy), ty = smooth(gy - y0), y1 = (y0 + 1) % cells;
    for (let x = 0; x < N; x++) {
      const gx = (x / N) * cells, x0 = Math.floor(gx), tx = smooth(gx - x0), x1 = (x0 + 1) % cells;
      const top = lattice[y0 * cells + x0] * (1 - tx) + lattice[y0 * cells + x1] * tx;
      const bottom = lattice[y1 * cells + x0] * (1 - tx) + lattice[y1 * cells + x1] * tx;
      out[y * N + x] = top * (1 - ty) + bottom * ty;
    }
  }
  return out;
}

// Formation: clumps of pulp a few millimetres across, uneven in density.
const formation = new Float32Array(N * N);
for (const [cells, weight] of [[6, 0.45], [12, 0.3], [24, 0.17], [48, 0.08]] as const) {
  const layer = valueNoise(cells);
  for (let i = 0; i < formation.length; i++) formation[i] += layer[i] * weight;
}

// Grain: per-pixel noise, softened by a 3 x 3 blur so it reads as paper tooth, not sensor noise.
const raw = Float32Array.from({ length: N * N }, () => gauss());
const grain = new Float32Array(N * N);
for (let y = 0; y < N; y++) {
  for (let x = 0; x < N; x++) {
    let sum = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) sum += raw[wrap(y + dy) * N + wrap(x + dx)] * (dx || dy ? 1 : 2);
    grain[y * N + x] = sum / 10;
  }
}

// Fibres: thin curved strokes, mostly near horizontal, some darker than the sheet and some lighter.
const fibres = new Float32Array(N * N);
function splat(x: number, y: number, amount: number, radius: number) {
  const r = Math.ceil(radius + 1);
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const px = Math.round(x) + dx, py = Math.round(y) + dy;
      const d2 = (px - x) ** 2 + (py - y) ** 2;
      const w = Math.exp(-d2 / (2 * radius * radius));
      if (w > 0.02) fibres[wrap(py) * N + wrap(px)] += amount * w;
    }
  }
}
const scale = N / 1024;
for (let f = 0; f < 2600 * scale * scale; f++) {
  let x = random() * N, y = random() * N;
  let angle = gauss() * 0.55 + (random() < 0.5 ? 0 : Math.PI);
  const length = (10 + random() ** 2 * 70) * scale;
  const width = (0.45 + random() * 0.5) * scale;
  const tone = random() < 0.72 ? -(0.35 + random() * 0.65) : 0.4 + random() * 0.6;
  // A gentle, steady curve: enough bend to look natural, never enough to loop.
  const bend = gauss() * 0.006;
  for (let s = 0; s < length; s += 0.5) {
    // Fibres fade in and out at the ends, where they dip into the sheet.
    const fade = Math.sin(Math.PI * (s / length));
    splat(x, y, tone * fade, width);
    angle += bend + gauss() * 0.008;
    x += Math.cos(angle) * 0.5;
    y += Math.sin(angle) * 0.5;
  }
}

// Specks: rare, tiny, warm-dark inclusions.
for (let k = 0; k < 14 * scale * scale; k++) splat(random() * N, random() * N, -(2 + random() * 3), (0.6 + random() * 0.7) * scale);

// Combine into a signed deviation from the bare sheet, then into a multiply layer. The bare sheet
// sits a little below white, so lighter fibres and thin spots can still show; darker parts lean
// toward a warm brown, as unbleached pulp does.
const NEUTRAL = 250;
const BROWN = [96, 78, 56];
const pixels = Buffer.alloc(N * N * 3);
for (let i = 0; i < N * N; i++) {
  const d = 0.038 * formation[i] + 0.02 * grain[i] + 0.038 * Math.tanh(fibres[i] * 1.6);
  for (let c = 0; c < 3; c++) {
    const value = d < 0
      ? NEUTRAL + (BROWN[c] - NEUTRAL) * Math.min(1, -d * 1.15)
      : NEUTRAL + (255 - NEUTRAL) * Math.min(1, d * 14);
    pixels[i * 3 + c] = Math.round(value);
  }
}

// PNG: RGB, no filter on any row.
function chunk(type: string, data: Buffer) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'latin1');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
}
const header = Buffer.alloc(13);
header.writeUInt32BE(N, 0);
header.writeUInt32BE(N, 4);
header.set([8, 2, 0, 0, 0], 8);
const rows = Buffer.alloc(N * (N * 3 + 1));
for (let y = 0; y < N; y++) pixels.copy(rows, y * (N * 3 + 1) + 1, y * N * 3, (y + 1) * N * 3);
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', header),
  chunk('IDAT', deflateSync(rows, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);
const file = path.join(process.cwd(), 'public', 'paper.png');
writeFileSync(file, png);
console.log(`${file}: ${N} x ${N}, ${(png.length / 1024).toFixed(0)} KB`);
