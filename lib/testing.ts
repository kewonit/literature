import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after } from 'node:test';

// Points lib/db at an empty folder for this test file. Call it before the first
// dynamic import of a module that opens the database; static imports run too early.
export function freshDataDir() {
  const dir = mkdtempSync(path.join(tmpdir(), 'literature-test-'));
  process.env.LITERATURE_DATA_DIR = dir;
  after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}
