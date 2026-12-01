import { readFileSync } from 'node:fs';
import path from 'node:path';
import { notFound } from 'next/navigation';

import WritingBook from '@/app/components/book/WritingBook';
import { feedOf } from '@/lib/book/feed';
import { beats, bible, prompt } from '@/samples/lantern/book';

// A preview of the writing view with a sample book's real material and no API calls:
// the idea, the bible, the outline and three chapters, one every few seconds.
export default function WritingPreview() {
  if (process.env.NODE_ENV === 'production') notFound();
  const chapter = (index: number) => ({
    index,
    title: beats[index - 1].title,
    text: readFileSync(path.join(process.cwd(), 'samples', 'lantern', `${String(index).padStart(2, '0')}.md`), 'utf8'),
  });
  const total = beats.length;
  const planned = beats.map(beat => ({ ...beat, target: 0.5 }));
  const feeds = [
    feedOf({ prompt, total }),
    feedOf({ prompt, bible, total }),
    feedOf({ prompt, bible, beats: planned, total }),
    ...[1, 2, 3].map(i => feedOf({ prompt, bible, beats: planned, last: chapter(i), total })),
  ];
  return (
    <main className="page">
      <WritingBook initial={{ status: 'running', step: 'Plan', progress: 0.02, feed: feeds[0] }} demo={{ feeds, every: 16000 }} />
    </main>
  );
}
