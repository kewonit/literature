// DeepSeek list prices, kept apart from the API client so the browser can estimate costs.

export type Price = { hit: number; miss: number; out: number };

// USD per 1M tokens at off-peak rates; peak hours cost double.
export const PRICES: Record<string, Price> = {
  'deepseek-flash': { hit: 0.003, miss: 0.15, out: 0.6 },
  'deepseek-v4-pro': { hit: 0.022, miss: 0.66, out: 1.98 },
};

// Peak: 01:00 to 04:00 and 06:00 to 10:00 UTC on weekdays.
export function isPeak(date = new Date()) {
  const day = date.getUTCDay();
  const hour = date.getUTCHours();
  return day !== 0 && day !== 6 && ((hour >= 1 && hour < 4) || (hour >= 6 && hour < 10));
}
