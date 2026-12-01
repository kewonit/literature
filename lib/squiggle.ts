export function squigglePath(width: number, seed: number) {
  let n = seed;
  const random = () => (n = n * 16807 % 2147483647) / 2147483647;
  const step = 5.5;
  let d = 'M1 3.5';
  let up = true;
  for (let x = 1; x < width - 1; x += step) {
    const w = Math.min(step, width - 1 - x);
    const amplitude = (2.1 + (random() - 0.5) * 1.1) * (up ? -1 : 1);
    d += ` q${(w / 2).toFixed(2)} ${amplitude.toFixed(2)} ${w.toFixed(2)} 0`;
    up = !up;
  }
  return d;
}
