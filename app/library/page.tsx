import Link from 'next/link';

import BookCover from '@/app/components/book/BookCover';
import { getBook } from '@/lib/book/store';
import type { Job } from '@/lib/db/schema';
import { listJobs } from '@/lib/jobs';
import { requireUser } from '@/lib/session';
import { listSharedWith } from '@/lib/shares';

// Readers see the length of a finished book; only admins see what the models cost.
function meta(job: Job, admin: boolean) {
  if (job.status === 'failed') return 'failed';
  if (job.status === 'done') return admin ? `$${job.costUsd.toFixed(2)}` : `${job.options.pages ?? 50} pages`;
  return `${Math.round(job.progress * 100)}%`;
}

function Row({ label, jobs, admin }: { label: string; jobs: Job[]; admin: boolean }) {
  return (
    <section className="library-section">
      <h2 className="range-line">{label}</h2>
      <ul className="library-row" aria-label={label}>
        {jobs.map(job => {
          const book = getBook(job.id);
          return (
            <li key={job.id}>
              <Link href={`/b/${job.id}`}>
                <BookCover size="small" title={job.title ?? 'Untitled'} seed={job.id} chapters={book?.chapters} image={book?.cover ? `/api/books/${job.id}/cover` : undefined} />
                <span className="library-title">{job.title ?? job.prompt}</span>
                <span className="meta">{meta(job, admin)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default async function Library() {
  const user = await requireUser();
  const own = listJobs(user.id);
  const shared = listSharedWith(user.id);
  const admin = user.role === 'admin';

  if (!own.length && !shared.length) {
    return (
      <main className="page">
        <Link href="/new">New</Link>
      </main>
    );
  }

  return (
    <main className="page">
      <div className="library">
        {own.length > 0 ? <Row label="Your books" jobs={own} admin={admin} /> : <p><Link href="/new">New</Link></p>}
        {shared.length > 0 && <Row label="Shared with you" jobs={shared} admin={admin} />}
      </div>
    </main>
  );
}
