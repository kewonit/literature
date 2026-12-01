import { isPeak, PRICES } from '@/lib/prices';
import { chapterCount, chapterWords, DEFAULT_CONTROL, STRICT, type BookSettings, type Control } from './settings';

// Rough cost and time before anything runs, from token budgets that mirror the
// calls in plan.ts and write.ts. Real spend is recorded per call in lib/llm.ts.

// `parallel` calls run beside others, so they add cost but not time.
type Call = { model: string; hit?: number; miss: number; out: number; times?: number; parallel?: boolean };

const WRITER = 'deepseek-flash';
const PLANNER = 'deepseek-v4-pro';
// Output tokens per second, plus a fixed wait per call.
const SPEED: Record<string, number> = { [WRITER]: 60, [PLANNER]: 40 };
const LATENCY = 1.5;
export const IMAGE_COVER_USD = 0.011;

function bookCalls({ pages, formulas, control = DEFAULT_CONTROL }: Pick<BookSettings, 'pages' | 'formulas'> & { control?: Control }): Call[] {
  const n = chapterCount(pages);
  // A repair round only runs when the check finds something; about half the time.
  const checks = formulas.literature.on ? 1 + 0.5 * (STRICT[formulas.literature.strictness].rounds - 1) : 0;
  const system = 2000 + n * 40;
  // A chapter of 1,200 words is about 1,700 tokens; shorter chapters scale down.
  const prose = Math.round(1700 * chapterWords(pages) / 1200);
  return [
    { model: PLANNER, miss: 900, out: 2500 },
    { model: PLANNER, miss: 2500 + n * 30, out: 1500 + n * 170 },
    { model: WRITER, hit: system, miss: 2200, out: prose, times: n },
    { model: WRITER, miss: 800 + prose, out: 250, times: n * checks },
    { model: WRITER, miss: 900, out: 700, times: n * 0.5 },
    { model: WRITER, miss: 300 + prose, out: 700, times: n },
    // Each extra draft is written, checked and measured beside the first.
    { model: WRITER, hit: system, miss: 2200, out: prose, times: n * (control.drafts - 1), parallel: true },
    { model: WRITER, miss: 800 + prose, out: 250, times: n * (control.drafts - 1) * (formulas.literature.on ? 1 : 0), parallel: true },
    { model: WRITER, miss: 300 + prose, out: 700, times: n * (control.drafts - 1), parallel: true },
  ];
}

function total(calls: Call[], peak: boolean) {
  let usd = 0;
  let seconds = 0;
  for (const call of calls) {
    const price = PRICES[call.model];
    const times = call.times ?? 1;
    usd += times * ((call.hit ?? 0) * price.hit + call.miss * price.miss + call.out * price.out) / 1e6;
    if (!call.parallel) seconds += times * (call.out / SPEED[call.model] + LATENCY);
  }
  return { usd: peak ? usd * 2 : usd, minutes: Math.max(1, Math.round(seconds / 60)) };
}

export function estimateBook(settings: Pick<BookSettings, 'pages' | 'cover' | 'formulas'> & { control?: Control }, peak = isPeak()) {
  const { usd, minutes } = total(bookCalls(settings), peak);
  return { chapters: chapterCount(settings.pages), usd: usd + (settings.cover === 'image' ? IMAGE_COVER_USD : 0), minutes };
}
