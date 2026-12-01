// Fixed-window attempt counters kept in memory, which is enough for the one web
// process the platform runs. Behind Cloudflare the edge can add its own limits;
// these hold even when it does not.

type Window = { count: number; resetAt: number };

const windows = new Map<string, Window>();

export type Limit = { attempts: number; windowMs: number };

// Ten log-in attempts per address and per account every 15 minutes, and five
// sign-ups per address every hour.
export const LOGIN_LIMIT: Limit = { attempts: 10, windowMs: 15 * 60 * 1000 };
export const SIGNUP_LIMIT: Limit = { attempts: 5, windowMs: 60 * 60 * 1000 };

export type Verdict = { allowed: true } | { allowed: false; retryAfterMs: number };

// Counts one attempt against `key` and says whether it is still within the limit.
export function attempt(key: string, limit: Limit, now = Date.now()): Verdict {
  const current = windows.get(key);
  if (!current || current.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + limit.windowMs });
    if (windows.size > 10_000) prune(now);
    return { allowed: true };
  }
  current.count += 1;
  return current.count <= limit.attempts ? { allowed: true } : { allowed: false, retryAfterMs: current.resetAt - now };
}

function prune(now: number) {
  for (const [key, window] of windows) if (window.resetAt <= now) windows.delete(key);
}

// Both the address and the account count, so neither many accounts from one
// address nor many addresses against one account get unlimited tries.
export function allowLogin(ip: string, email: string, now = Date.now()): Verdict {
  const byIp = attempt(`login:ip:${ip}`, LOGIN_LIMIT, now);
  const byAccount = attempt(`login:email:${email.trim().toLowerCase()}`, LOGIN_LIMIT, now);
  if (!byIp.allowed) return byIp;
  return byAccount;
}

export function allowSignup(ip: string, now = Date.now()): Verdict {
  return attempt(`signup:ip:${ip}`, SIGNUP_LIMIT, now);
}

export function tooManyMessage(verdict: Extract<Verdict, { allowed: false }>) {
  const minutes = Math.max(1, Math.ceil(verdict.retryAfterMs / 60_000));
  return `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`;
}

// For tests.
export function resetRateLimits() {
  windows.clear();
}
