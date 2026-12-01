import type { Bible, Beat, Thread } from '@/lib/book/schema';
import * as keepersLedger from './keepers-ledger/book';
import * as lantern from './lantern/book';
import * as threeKilometres from './three-kilometres/book';

export type Sample = {
  dir: string;
  pages: number;
  prompt: string;
  bible: Bible;
  threads: Thread[];
  beats: Omit<Beat, 'target'>[];
};

// Seeded in this order; the library lists the newest first.
export const SAMPLES: Sample[] = [
  { dir: 'keepers-ledger', pages: 50, ...keepersLedger },
  { dir: 'lantern', pages: 60, ...lantern },
  { dir: 'three-kilometres', pages: 200, ...threeKilometres },
];
