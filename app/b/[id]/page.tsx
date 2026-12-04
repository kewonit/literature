import { notFound } from 'next/navigation';

import BookCover from '@/app/components/book/BookCover';
import BookReader from '@/app/components/book/BookReader';
import WritingBook from '@/app/components/book/WritingBook';
import JobProgress from '@/app/components/JobProgress';
import { canManage, readableJob } from '@/lib/access';
import { feedOf } from '@/lib/book/feed';
import { getBook, lastChapter, listChapters } from '@/lib/book/store';
import { requireUser } from '@/lib/session';
import { listBookShares, listShareLinks } from '@/lib/shares';
import { appUrl } from '@/lib/url';
import PrintButton from './PrintButton';
import SharePanel from './SharePanel';

export default async function BookPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  // A book the user may not read looks the same as one that does not exist.
  const job = readableJob(user, id);
  const book = job ? getBook(id) : undefined;
  if (!job || !book) notFound();
  const chapters = listChapters(id);
  const title = job.title ?? 'Untitled';
  const image = book.cover ? `/api/books/${id}/cover` : undefined;
  const manage = canManage(user, job);
  // While the worker writes, the page shows the book being written instead of the cover.
  const active = job.status === 'queued' || job.status === 'running';
  const feed = active ? feedOf({ prompt: job.prompt, bible: book.bible, beats: book.beats, last: lastChapter(id), total: book.chapters }) : undefined;
  const origin = manage && job.status === 'done' ? await appUrl() : undefined;

  return (
    <main className="page">
      <h1 className="sr-only">{title}</h1>
      {active ? (
        <WritingBook id={id} initial={{ status: job.status, step: job.step, progress: job.progress, feed }} />
      ) : chapters.length > 0 ? (
        <BookReader
          id={id}
          title={title}
          genre={book.bible?.genre}
          logline={book.bible?.logline}
          score={book.metrics?.index}
          image={image}
          chapters={chapters.map(({ index, title, text }) => ({ index, title, text }))}
        />
      ) : (
        <div className="book-hero">
          <BookCover title={title} seed={id} chapters={book.chapters} image={image} />
        </div>
      )}

      <div className="book-hero">
        {!job.title && !active && <p className="page-title">{job.prompt}</p>}
        {!active && <JobProgress id={id} initial={job} retry={manage} />}
        {job.status === 'done' && (
          <div className="actions">
            <a href={`/api/books/${id}/markdown`}>Markdown</a>
            <a href={`/api/books/${id}/docx`}>Word</a>
            <PrintButton />
          </div>
        )}
      </div>

      {origin && (
        <SharePanel
          id={id}
          links={listShareLinks(id).map(link => ({ token: link.token, url: `${origin}/share/${link.token}` }))}
          people={listBookShares(id)}
        />
      )}
    </main>
  );
}
