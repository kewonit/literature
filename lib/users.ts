import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { eq, isNull } from 'drizzle-orm';

import { db } from '@/lib/db';
import { creditLedger, jobs, users, type Role } from '@/lib/db/schema';
import { hashPassword, verifyPassword, wastePasswordCheck } from '@/lib/password';

// What the app may see of a user; the password hash never leaves this module.
export type SessionUser = { id: string; email: string; name: string; role: Role; credits: number };
const PUBLIC = { id: users.id, email: users.email, name: users.name, role: users.role, credits: users.credits };

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export function starterCredits() {
  const value = Number(process.env.STARTER_CREDITS ?? 10);
  return Number.isInteger(value) && value >= 0 ? value : 10;
}

export function getUser(id: string): SessionUser | undefined {
  return db.select(PUBLIC).from(users).where(eq(users.id, id)).get();
}

export function findUserByEmail(email: string): SessionUser | undefined {
  return db.select(PUBLIC).from(users).where(eq(users.email, normalizeEmail(email))).get();
}

// Undefined when the email already has an account. New users get the starter
// credits in the same transaction as their ledger row.
export async function createUser({ email, name, password, role = 'user' }: { email: string; name: string; password: string; role?: Role }) {
  const id = randomBytes(9).toString('base64url');
  const passwordHash = await hashPassword(password);
  const credits = role === 'admin' ? 0 : starterCredits();
  const created = db.transaction(tx => {
    const { changes } = tx.insert(users).values({ id, email: normalizeEmail(email), name: name.trim(), passwordHash, role, credits }).onConflictDoNothing().run();
    if (!changes) return false;
    if (credits > 0) tx.insert(creditLedger).values({ userId: id, delta: credits, reason: 'signup', ref: id }).run();
    return true;
  });
  return created ? getUser(id) : undefined;
}

function sameSecret(a: string, b: string) {
  // Hash both sides so the comparison is constant-time regardless of length.
  const digest = (value: string) => createHmac('sha256', 'literature').update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}

// While ADMIN_EMAIL and ADMIN_PASSWORD are set they are the only way into that
// account: a login with them creates or updates the admin and gives it every
// book that has no owner (books from before accounts, and seeded samples).
async function adminLogin(email: string, password: string) {
  const adminEmail = process.env.ADMIN_EMAIL ? normalizeEmail(process.env.ADMIN_EMAIL) : '';
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword || email !== adminEmail) return undefined;
  if (!sameSecret(password, adminPassword)) return null;
  const existing = db.select({ id: users.id, passwordHash: users.passwordHash }).from(users).where(eq(users.email, email)).get();
  const passwordHash = existing && await verifyPassword(password, existing.passwordHash) ? existing.passwordHash : await hashPassword(password);
  const id = existing?.id ?? randomBytes(9).toString('base64url');
  db.transaction(tx => {
    if (existing) tx.update(users).set({ role: 'admin', passwordHash }).where(eq(users.id, id)).run();
    else tx.insert(users).values({ id, email, name: 'Admin', passwordHash, role: 'admin' }).run();
    tx.update(jobs).set({ ownerId: id }).where(isNull(jobs.ownerId)).run();
  });
  return getUser(id) ?? null;
}

export async function authenticate(emailInput: string, password: string) {
  const email = normalizeEmail(emailInput);
  const admin = await adminLogin(email, password);
  if (admin !== undefined) return admin;
  const row = db.select({ id: users.id, passwordHash: users.passwordHash }).from(users).where(eq(users.email, email)).get();
  if (!row) return wastePasswordCheck(password).then(() => null);
  return (await verifyPassword(password, row.passwordHash)) ? getUser(row.id) ?? null : null;
}
