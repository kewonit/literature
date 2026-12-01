import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';

import BookReader from '@/app/components/book/BookReader';
import { getBook, listChapters } from '@/lib/book/store';
import { sharedJob } from '@/lib/shares';

type Props = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const job = sharedJob((await params).token);
  return { title: job?.title ? `${job.title} · Literature` : 'Literature', robots: { index: false, follow: false } };
}

// The public reader behind a share link: the book and nothing that changes it.
export default async function SharedBook({ params }: Props) {
  await connection();
  const { token } = await params;
  const job = sharedJob(token);
  const book = job ? getBook(job.id) : undefined;
  const chapters = job ? listChapters(job.id) : [];
  if (!job || !book || !chapters.length) notFound();
  const title = job.title ?? 'Untitled';

  return (
    <main className="page shared">
      <h1 className="page-title shared-title">{title}</h1>
      <BookReader
        id={job.id}
        title={title}
        genre={book.bible?.genre}
        logline={book.bible?.logline}
        score={book.metrics?.index}
        image={book.cover ? `/api/share/${token}/cover` : undefined}
        chapters={chapters.map(({ index, title, text }) => ({ index, title, text }))}
      />
      <p className="small share-credit"><Link href="/">Made with Literature</Link></p>
    </main>
  );
}
