import { index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

import type { Bible, Beat, Coherence, Thread } from '@/lib/book/schema';
import type { Control, Formulas, Story } from '@/lib/book/settings';

export type JobKind = 'book';
export type JobStatus = 'queued' | 'running' | 'done' | 'failed';
export type CoverStyle = 'type' | 'image';
export type JobOptions = {
  pages?: number;
  cover?: CoverStyle;
  story?: Story;
  formulas?: { [K in keyof Formulas]?: Partial<Formulas[K]> };
  control?: Partial<Control>;
};
export type Role = 'user' | 'admin';
export type LedgerReason = 'signup' | 'purchase' | 'book' | 'admin';

const now = () => new Date();

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  // Stored lowercased so the unique index ignores case.
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  passwordHash: text('password_hash').notNull(),
  role: text('role', { enum: ['user', 'admin'] }).$type<Role>().notNull().default('user'),
  credits: integer('credits').notNull().default(0),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().$defaultFn(now),
});

export const jobs = sqliteTable('jobs', {
  id: text('id').primaryKey(),
  kind: text('kind', { enum: ['book'] }).$type<JobKind>().notNull(),
  status: text('status', { enum: ['queued', 'running', 'done', 'failed'] }).$type<JobStatus>().notNull().default('queued'),
  prompt: text('prompt').notNull(),
  options: text('options', { mode: 'json' }).$type<JobOptions>().notNull(),
  title: text('title'),
  step: text('step'),
  progress: real('progress').notNull().default(0),
  costUsd: real('cost_usd').notNull().default(0),
  error: text('error'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().$defaultFn(now),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull().$defaultFn(now).$onUpdateFn(now),
  // Null for books made by scripts or before accounts; the admin claims them.
  ownerId: text('owner_id').references(() => users.id, { onDelete: 'set null' }),
}, table => [index('jobs_owner_idx').on(table.ownerId)]);

export const books = sqliteTable('books', {
  id: text('id').primaryKey().references(() => jobs.id, { onDelete: 'cascade' }),
  chapters: integer('chapters').notNull(),
  bible: text('bible', { mode: 'json' }).$type<Bible>(),
  beats: text('beats', { mode: 'json' }).$type<Beat[]>(),
  threads: text('threads', { mode: 'json' }).$type<Thread[]>(),
  metrics: text('metrics', { mode: 'json' }).$type<Coherence>(),
  cover: text('cover'),
});

export const chapters = sqliteTable('chapters', {
  bookId: text('book_id').notNull().references(() => books.id, { onDelete: 'cascade' }),
  index: integer('index').notNull(),
  title: text('title').notNull(),
  text: text('text').notNull(),
  summary: text('summary').notNull(),
  entities: text('entities', { mode: 'json' }).$type<string[]>().notNull(),
  target: real('target').notNull(),
  tension: real('tension').notNull(),
  claims: integer('claims').notNull(),
  contradictions: integer('contradictions').notNull(),
  closed: text('closed', { mode: 'json' }).$type<string[]>().notNull(),
}, table => [primaryKey({ columns: [table.bookId, table.index] })]);

export const facts = sqliteTable('facts', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  bookId: text('book_id').notNull().references(() => books.id, { onDelete: 'cascade' }),
  chapter: integer('chapter').notNull(),
  subject: text('subject').notNull(),
  predicate: text('predicate').notNull(),
  object: text('object').notNull(),
});

// Every change to a balance. SQLite treats nulls as distinct, so the unique
// index only binds rows that carry a ref (a job, an order or a user id).
export const creditLedger = sqliteTable('credit_ledger', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  delta: integer('delta').notNull(),
  reason: text('reason', { enum: ['signup', 'purchase', 'book', 'admin'] }).$type<LedgerReason>().notNull(),
  ref: text('ref'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().$defaultFn(now),
}, table => [
  uniqueIndex('credit_ledger_reason_ref_idx').on(table.reason, table.ref),
  index('credit_ledger_user_idx').on(table.userId),
]);

export const payments = sqliteTable('payments', {
  id: text('id').primaryKey(), // Polar order id
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  productId: text('product_id').notNull(),
  credits: integer('credits').notNull(),
  amountCents: integer('amount_cents').notNull(),
  currency: text('currency').notNull(),
  webhookId: text('webhook_id'),
  // Lets the page that checkout returns to find the order the webhook recorded.
  checkoutId: text('checkout_id'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().$defaultFn(now),
}, table => [index('payments_user_idx').on(table.userId), index('payments_checkout_idx').on(table.checkoutId)]);

export const shareLinks = sqliteTable('share_links', {
  token: text('token').primaryKey(),
  bookId: text('book_id').notNull().references(() => books.id, { onDelete: 'cascade' }),
  createdBy: text('created_by').notNull().references(() => users.id, { onDelete: 'cascade' }),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().$defaultFn(now),
  revokedAt: integer('revoked_at', { mode: 'timestamp_ms' }),
}, table => [index('share_links_book_idx').on(table.bookId)]);

export const bookShares = sqliteTable('book_shares', {
  bookId: text('book_id').notNull().references(() => books.id, { onDelete: 'cascade' }),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  sharedBy: text('shared_by').notNull().references(() => users.id, { onDelete: 'cascade' }),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().$defaultFn(now),
}, table => [primaryKey({ columns: [table.bookId, table.userId] }), index('book_shares_user_idx').on(table.userId)]);

export type Job = typeof jobs.$inferSelect;
export type Book = typeof books.$inferSelect;
export type Chapter = typeof chapters.$inferSelect;
export type User = typeof users.$inferSelect;
