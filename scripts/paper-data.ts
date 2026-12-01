import Database from 'better-sqlite3';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { ALL_PROMPTS, type Result } from './experiment-config';

// Turns data/experiment/results.json into the numbers and figures the paper reads:
// paper/data/summary.json, paper/data/results.json and three SVG charts.
const SOURCE = path.join(process.cwd(), process.env.LITERATURE_DATA_DIR || 'data/experiment', 'results.json');
const OUT = path.join(process.cwd(), 'paper');
const CONDITIONS = [
  { key: 'open', label: 'Open loop', drafts: 1 },
  { key: 'feedback', label: 'Feedback', drafts: 1 },
  { key: 'best2', label: 'Feedback + best of 2', drafts: 2 },
  { key: 'best3', label: 'Feedback + best of 3', drafts: 3 },
];

const results = JSON.parse(readFileSync(SOURCE, 'utf8')) as Result[];
const mean = (xs: number[]) => xs.reduce((sum, x) => sum + x, 0) / Math.max(xs.length, 1);
const se = (xs: number[]) => (xs.length > 1 ? Math.sqrt(xs.reduce((sum, x) => sum + (x - mean(xs)) ** 2, 0) / (xs.length - 1) / xs.length) : 0);

// Per-book measures. "Judge" measures come from the separate blind audit.
function measures(r: Result) {
  const words = r.chapters.reduce((sum, c) => sum + c.words, 0);
  const judgeTension = r.judge.tension;
  return {
    cost: r.costUsd,
    seconds: r.seconds,
    words,
    literature: r.internal.index,
    energy: r.internal.energy,
    arc: r.internal.arc,
    continuity: r.internal.continuity,
    overdue: r.internal.threads,
    selfDrift: mean(r.chapters.map(c => Math.abs(c.tension - c.target))),
    judgeDrift: mean(r.chapters.map((c, i) => Math.abs((judgeTension[i] ?? c.tension) - c.target))),
    contradictionsPer1k: (r.judge.contradictions.length / Math.max(words, 1)) * 1000,
    payoff: r.judge.threads.length ? r.judge.threads.filter(t => t.paidOff).length / r.judge.threads.length : 1,
    sentenceWords: r.text.sentenceWords,
  };
}
type Measures = ReturnType<typeof measures>;
const KEYS = Object.keys(measures(results[0])) as (keyof Measures)[];

// Seeded bootstrap so the numbers in the paper do not move between builds.
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}
function bootstrap(diffs: number[], draws = 10000) {
  if (diffs.length < 2) return { low: NaN, high: NaN };
  const random = rng(7);
  const means = Array.from({ length: draws }, () => mean(diffs.map(() => diffs[Math.floor(random() * diffs.length)]))).sort((a, b) => a - b);
  return { low: means[Math.floor(draws * 0.025)], high: means[Math.floor(draws * 0.975)] };
}

const byCondition = Object.fromEntries(CONDITIONS.map(c => [c.key, results.filter(r => r.condition === c.key)]));
const prompts = [...new Set(results.map(r => r.prompt))].sort((a, b) => a - b);
// Only premises written under every condition enter the paired comparison.
const complete = prompts.filter(p => CONDITIONS.every(c => byCondition[c.key].some(r => r.prompt === p)));
const pick = (key: string, prompt: number) => byCondition[key].find(r => r.prompt === prompt)!;

// Every API charge of the study, including planning, judging and books that failed part way.
const ledger = path.join(path.dirname(SOURCE), 'literature.db');
const studyUsd = existsSync(ledger) ? (new Database(ledger, { readonly: true }).prepare('select sum(cost_usd) as usd from jobs').get() as { usd: number }).usd : NaN;

const summary = {
  studyUsd,
  premisesPlanned: ALL_PROMPTS.length,
  books: results.length,
  premises: complete.length,
  chaptersPerBook: Math.round(mean(results.map(r => r.chapters.length))),
  wordsPerBook: Math.round(mean(results.map(r => measures(r).words))),
  totalUsd: results.reduce((sum, r) => sum + r.costUsd + r.judge.costUsd, 0),
  judgeUsd: results.reduce((sum, r) => sum + r.judge.costUsd, 0),
  conditions: CONDITIONS.map(c => {
    const rows = complete.map(p => measures(pick(c.key, p)));
    const base = complete.map(p => measures(pick('open', p)));
    return {
      ...c,
      n: rows.length,
      mean: Object.fromEntries(KEYS.map(k => [k, mean(rows.map(r => r[k]))])),
      se: Object.fromEntries(KEYS.map(k => [k, se(rows.map(r => r[k]))])),
      // Paired difference against open loop on the same premise, with a 95% bootstrap interval.
      vsOpen: Object.fromEntries(KEYS.map(k => {
        const diffs = rows.map((r, i) => r[k] - base[i][k]);
        return [k, { mean: mean(diffs), ...bootstrap(diffs), better: diffs.filter(d => (k === 'literature' || k === 'payoff' ? d > 0 : d < 0)).length }];
      })),
    };
  }),
  // How much the chosen draft improves on an average draft of the same chapter.
  selection: CONDITIONS.filter(c => c.drafts > 1).map(c => {
    const reports = byCondition[c.key].flatMap(r => r.drafts);
    const gains = reports.map(d => mean(d.energies) - d.energies[d.chosen]);
    return { key: c.key, label: c.label, chapters: reports.length, meanDraft: mean(reports.map(d => mean(d.energies))), chosen: mean(reports.map(d => d.energies[d.chosen])), gain: mean(gains), firstWins: reports.filter(d => d.chosen === 0).length };
  }),
  // Does the system's own measurement agree with the blind judge? Pearson r over all books.
  agreement: (() => {
    const pearson = (xs: number[], ys: number[]) => {
      const mx = mean(xs);
      const my = mean(ys);
      const cov = xs.reduce((sum, x, i) => sum + (x - mx) * (ys[i] - my), 0);
      const vx = xs.reduce((sum, x) => sum + (x - mx) ** 2, 0);
      const vy = ys.reduce((sum, y) => sum + (y - my) ** 2, 0);
      return cov / Math.sqrt(vx * vy || 1);
    };
    const pairs = results.flatMap(r => r.chapters.map((c, i) => [c.tension, r.judge.tension[i]] as const).filter(([, j]) => j !== undefined));
    const books = results.map(measures);
    return {
      chapters: pairs.length,
      tension: pearson(pairs.map(p => p[0]), pairs.map(p => p[1] as number)),
      books: books.length,
      literatureVsJudgedDrift: pearson(books.map(b => b.literature), books.map(b => b.judgeDrift)),
      literatureVsContradictions: pearson(books.map(b => b.literature), books.map(b => b.contradictionsPer1k)),
      selfVsJudgedDrift: pearson(books.map(b => b.selfDrift), books.map(b => b.judgeDrift)),
    };
  })(),
  // Planned target and judged tension per chapter position, averaged over premises.
  tracking: CONDITIONS.map(c => ({
    key: c.key,
    label: c.label,
    target: Array.from({ length: 6 }, (_, i) => mean(byCondition[c.key].map(r => r.chapters[i]?.target).filter((x): x is number => x !== undefined))),
    judge: Array.from({ length: 6 }, (_, i) => mean(byCondition[c.key].map(r => r.judge.tension[i]).filter((x): x is number => x !== undefined))),
    self: Array.from({ length: 6 }, (_, i) => mean(byCondition[c.key].map(r => r.chapters[i]?.tension).filter((x): x is number => x !== undefined))),
  })),
};

// ---------- charts ----------
// Drawn in points for an IEEE page: one column is 250 pt wide, the full text width 512 pt.
// Text is 8 pt Times, the same as the captions.
const INK = '#1a1a1a';
const GRAY = '#6b6b6b';
const FAINT = '#cfcfcf';
const COLORS = ['#8e99a6', '#2a78d6', '#d9822b', '#b03a2e'];
const FONT = 'font-family="Times New Roman, Times, serif" font-size="8"';
const SHORT = ['Open loop', 'Feedback', 'Best of 2', 'Best of 3'];

function frame(width: number, height: number, body: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}pt" height="${height}pt">\n<rect width="${width}" height="${height}" fill="#ffffff"/>\n${body}\n</svg>\n`;
}

// A round tick step (1, 2, 2.5 or 5 times a power of ten) and an axis maximum that is a multiple of it.
function ticks(max: number, count = 4) {
  const raw = (max || 1) / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(m => m * power).find(m => m >= raw) ?? raw;
  const top = Math.ceil((max || 1) / step) * step;
  const digits = Math.max(0, -Math.floor(Math.log10(step)) + (step / power === 2.5 ? 1 : 0));
  return { top, values: Array.from({ length: Math.round(top / step) }, (_, i) => (i + 1) * step), digits };
}

function axes(x0: number, y0: number, w: number, h: number, xTicks: [number, string][], yTicks: [number, string][], xLabel: string, yLabel: string) {
  const grid = yTicks.map(([y, t]) => `<line x1="${x0}" y1="${y}" x2="${x0 + w}" y2="${y}" stroke="${FAINT}" stroke-width="0.4" stroke-dasharray="1.5 2"/><text x="${x0 - 3}" y="${y + 2.6}" text-anchor="end" fill="${GRAY}" ${FONT}>${t}</text>`).join('\n');
  const marks = xTicks.map(([x, t]) => `<line x1="${x}" y1="${y0}" x2="${x}" y2="${y0 + 2.5}" stroke="${GRAY}" stroke-width="0.5"/><text x="${x}" y="${y0 + 10}" text-anchor="middle" fill="${GRAY}" ${FONT}>${t}</text>`).join('\n');
  const xl = xLabel ? `<text x="${x0 + w / 2}" y="${y0 + 20}" text-anchor="middle" fill="${INK}" ${FONT}>${xLabel}</text>` : '';
  const yl = yLabel ? `<text transform="translate(${x0 - 22} ${y0 - h / 2}) rotate(-90)" text-anchor="middle" fill="${INK}" ${FONT}>${yLabel}</text>` : '';
  return `${grid}\n<line x1="${x0}" y1="${y0}" x2="${x0 + w}" y2="${y0}" stroke="${INK}" stroke-width="0.6"/>\n<line x1="${x0}" y1="${y0}" x2="${x0}" y2="${y0 - h}" stroke="${INK}" stroke-width="0.6"/>\n${marks}\n${xl}\n${yl}`;
}

const legend = (y: number, x0: number, step: number, items: { label: string; mark: string }[]) =>
  items.map((item, i) => `${item.mark.replaceAll('X', String(x0 + i * step))}<text x="${x0 + i * step + 7}" y="${y + 2.8}" fill="${INK}" ${FONT}>${item.label}</text>`).join('\n');

// Quality against cost: one panel per measure, one point per condition with ±1 SE bars. Spans both columns.
function qualityCost() {
  const panels: { key: keyof Measures; label: string }[] = [
    { key: 'judgeDrift', label: '(a) Judged arc drift, lower is better' },
    { key: 'contradictionsPer1k', label: '(b) Contradictions per 1,000 words' },
    { key: 'literature', label: '(c) Score 𝓛, higher is better' },
  ];
  const W = 128;
  const H = 82;
  const xAxis = ticks(Math.max(...summary.conditions.map(c => c.mean.cost)) * 1.15, 3);
  const body = panels.map((panel, p) => {
    const x0 = 28 + p * (W + 42);
    const y0 = 108;
    const values = summary.conditions.map(c => c.mean[panel.key]);
    const errors = summary.conditions.map(c => c.se[panel.key]);
    const yAxis = ticks(Math.max(...values.map((v, i) => v + errors[i])) * 1.1, 4);
    const x = (v: number) => x0 + (v / xAxis.top) * W;
    const y = (v: number) => y0 - (v / yAxis.top) * H;
    const xTicks = [0, ...xAxis.values].map(v => [x(v), `$${v.toFixed(xAxis.digits)}`] as [number, string]);
    const yTicks = yAxis.values.map(v => [y(v), v.toFixed(yAxis.digits)] as [number, string]);
    // Joined in order of compute, so the trade-off reads as one curve.
    const line = summary.conditions.slice(1).map((c, i) => `<line x1="${x(summary.conditions[i].mean.cost)}" y1="${y(values[i])}" x2="${x(c.mean.cost)}" y2="${y(values[i + 1])}" stroke="${FAINT}" stroke-width="0.6"/>`).join('');
    const points = summary.conditions.map((c, i) => `<line x1="${x(c.mean.cost)}" y1="${y(values[i] - errors[i])}" x2="${x(c.mean.cost)}" y2="${y(values[i] + errors[i])}" stroke="${COLORS[i]}" stroke-width="0.9"/><circle cx="${x(c.mean.cost)}" cy="${y(values[i])}" r="2.4" fill="${COLORS[i]}" stroke="#fff" stroke-width="0.5"/>`).join('\n');
    return `${axes(x0, y0, W, H, xTicks, yTicks, 'Cost per book (USD)', '')}\n<text x="${x0}" y="${y0 - H - 8}" fill="${INK}" ${FONT}>${panel.label}</text>\n${line}\n${points}`;
  }).join('\n');
  const marks = SHORT.map((label, i) => ({ label, mark: `<circle cx="X" cy="146" r="2.4" fill="${COLORS[i]}"/>` }));
  return frame(512, 156, `${body}\n${legend(146, 150, 62, marks)}`);
}

// Planned tension against judged tension by chapter position. One column.
function tracking() {
  const x0 = 32;
  const y0 = 118;
  const W = 208;
  const H = 98;
  const x = (i: number) => x0 + 8 + (i / 5) * (W - 16);
  const y = (v: number) => y0 - v * H;
  const path = (values: number[]) => values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const series = summary.tracking.map((t, i) => `<path d="${path(t.judge)}" fill="none" stroke="${COLORS[i]}" stroke-width="1"/>${t.judge.map((v, j) => `<circle cx="${x(j)}" cy="${y(v)}" r="1.7" fill="${COLORS[i]}"/>`).join('')}`).join('\n');
  const target = `<path d="${path(summary.tracking[0].target)}" fill="none" stroke="${INK}" stroke-width="1.1" stroke-dasharray="3 2"/>`;
  const marks = [
    { label: 'Plan', mark: `<line x1="X" y1="148" x2="X" y2="148" stroke="${INK}"/><path d="M${'X'} 148h-6" stroke="${INK}" stroke-width="1.1" stroke-dasharray="3 2" transform="translate(5 0)"/>` },
    ...SHORT.map((label, i) => ({ label, mark: `<circle cx="X" cy="148" r="2" fill="${COLORS[i]}"/>` })),
  ];
  return frame(250, 158, `${axes(x0, y0, W, H, [0, 1, 2, 3, 4, 5].map(i => [x(i), String(i + 1)] as [number, string]), [0.25, 0.5, 0.75, 1].map(v => [y(v), v.toFixed(2)] as [number, string]), 'Chapter', 'Tension')}\n${target}\n${series}\n${legend(148, 14, 46, marks)}`);
}

// Energy of the chosen draft against the average draft, for best of 2 and best of 3. One column.
function selection() {
  const x0 = 32;
  const y0 = 108;
  const W = 208;
  const H = 88;
  const rows = summary.selection;
  const yAxis = ticks(Math.max(...rows.map(r => r.meanDraft)) * 1.15, 4);
  const y = (v: number) => y0 - (v / yAxis.top) * H;
  const bars = rows.flatMap((r, i) => {
    const cx = x0 + 55 + i * 100;
    return [
      `<rect x="${cx - 24}" y="${y(r.meanDraft)}" width="22" height="${y0 - y(r.meanDraft)}" fill="${FAINT}"/><text x="${cx - 13}" y="${y(r.meanDraft) - 3}" text-anchor="middle" fill="${GRAY}" ${FONT}>${r.meanDraft.toFixed(2)}</text>`,
      `<rect x="${cx + 2}" y="${y(r.chosen)}" width="22" height="${y0 - y(r.chosen)}" fill="${COLORS[1]}"/><text x="${cx + 13}" y="${y(r.chosen) - 3}" text-anchor="middle" fill="${INK}" ${FONT}>${r.chosen.toFixed(2)}</text>`,
      `<text x="${cx}" y="${y0 + 10}" text-anchor="middle" fill="${INK}" ${FONT}>${SHORT[i + 2]}</text>`,
    ];
  }).join('\n');
  const marks = [
    { label: 'Average draft', mark: `<rect x="X" y="134" width="5" height="5" fill="${FAINT}" transform="translate(-2.5 0)"/>` },
    { label: 'Chosen draft', mark: `<rect x="X" y="134" width="5" height="5" fill="${COLORS[1]}" transform="translate(-2.5 0)"/>` },
  ];
  return frame(250, 146, `${axes(x0, y0, W, H, [], yAxis.values.map(v => [y(v), v.toFixed(yAxis.digits)] as [number, string]), '', 'Chapter energy')}\n${bars}\n${legend(136.5, 70, 80, marks)}`);
}

mkdirSync(path.join(OUT, 'data'), { recursive: true });
mkdirSync(path.join(OUT, 'figures'), { recursive: true });
writeFileSync(path.join(OUT, 'data', 'summary.json'), JSON.stringify(summary, null, 1));
writeFileSync(path.join(OUT, 'data', 'premises.json'), JSON.stringify(ALL_PROMPTS.slice(0, prompts.length ? Math.max(...prompts) + 1 : 0), null, 1));
// The raw records, without chapter text, so the paper's numbers can be checked.
writeFileSync(path.join(OUT, 'data', 'results.json'), JSON.stringify(results.map(r => ({ ...r, judge: { ...r.judge } })), null, 1));
writeFileSync(path.join(OUT, 'figures', 'quality-cost.svg'), qualityCost());
writeFileSync(path.join(OUT, 'figures', 'tracking.svg'), tracking());
if (summary.selection.length && summary.selection.every(s => s.chapters > 0)) writeFileSync(path.join(OUT, 'figures', 'selection.svg'), selection());
console.log(`${summary.books} books, ${summary.premises} complete premises, $${summary.totalUsd.toFixed(3)} total`);
for (const c of summary.conditions) console.log(c.key.padEnd(9), Object.entries(c.mean).map(([k, v]) => `${k} ${Number(v).toFixed(3)}`).join('  '));
if (!existsSync(SOURCE)) process.exit(1);
