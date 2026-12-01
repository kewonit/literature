import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { charge, type Budget } from '@/lib/budget';
import { DATA_DIR } from '@/lib/db';
import { generateImage } from '@/lib/media/sunra';
import type { Bible } from './schema';
import { saveBook } from './store';

// 2:3 trade paperback; 832×1248 stays inside Klein's $0.011 tier.
const SIZE = { width: 832, height: 1248 };

export function coverPrompt(bible: Bible) {
  return [
    `Cover artwork for a ${bible.genre} novel.`,
    bible.cover || bible.logline,
    `Setting: ${bible.setting}`,
    'Painterly, restrained and atmospheric, one clear focal image, generous empty space in the upper third.',
    'No text, no letters, no title, no border, no frame.',
  ].join(' ');
}

export async function makeCover(budget: Budget, bookId: string, bible: Bible) {
  const { url, usd } = await generateImage(coverPrompt(bible), SIZE);
  charge(budget, usd);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Cover download failed: ${response.status}`);
  const dir = path.join(DATA_DIR, 'books', bookId);
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'cover.jpg');
  writeFileSync(file, Buffer.from(await response.arrayBuffer()));
  saveBook(bookId, { cover: file });
  return file;
}
