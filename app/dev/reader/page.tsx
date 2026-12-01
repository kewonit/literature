import { readFileSync } from 'node:fs';
import path from 'node:path';
import { notFound } from 'next/navigation';

import BookReader from '@/app/components/book/BookReader';
import { beats, bible } from '@/samples/lantern/book';

// A preview of the reader with the sample book and no database: for checking how
// the cover opens and the pages turn.
export default function ReaderPreview() {
  if (process.env.NODE_ENV === 'production') notFound();
  const chapters = beats.map((beat, i) => ({
    index: i + 1,
    title: beat.title,
    text: readFileSync(path.join(process.cwd(), 'samples', 'lantern', `${String(i + 1).padStart(2, '0')}.md`), 'utf8'),
  }));
  return (
    <main className="page">
      <h1 className="sr-only">{bible.title}</h1>
      <BookReader id="lantern" title={bible.title} genre={bible.genre} logline={bible.logline} chapters={chapters} />
    </main>
  );
}
