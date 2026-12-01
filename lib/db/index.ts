import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

import * as schema from './schema';

// Experiments point this elsewhere so their books never reach the app's worker.
export const DATA_DIR = process.env.LITERATURE_DATA_DIR ? path.resolve(process.env.LITERATURE_DATA_DIR) : path.join(process.cwd(), 'data');

type Db = BetterSQLite3Database<typeof schema>;

function open(): Db {
  mkdirSync(DATA_DIR, { recursive: true });
  const sqlite = new Database(path.join(DATA_DIR, 'literature.db'));
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('busy_timeout = 5000');
  sqlite.pragma('foreign_keys = ON');
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: path.join(process.cwd(), 'drizzle') });
  return db;
}

// Next dev re-evaluates modules on reload; keep one connection per process.
const globalDb = globalThis as typeof globalThis & { __literatureDb?: Db };
export const db = globalDb.__literatureDb ??= open();
