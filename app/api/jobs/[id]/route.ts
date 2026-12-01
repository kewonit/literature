import { readableJob } from '@/lib/access';
import { feedOf } from '@/lib/book/feed';
import { getBook, lastChapter } from '@/lib/book/store';
import { currentUser } from '@/lib/session';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  const job = readableJob(user, (await params).id);
  if (!job) return Response.json({ error: 'Not found' }, { status: 404 });
  const { status, step, progress, costUsd, error, title } = job;
  // A book in progress also sends what to show on the page being written.
  const book = status === 'queued' || status === 'running' ? getBook(job.id) : undefined;
  const feed = book ? feedOf({ prompt: job.prompt, bible: book.bible, beats: book.beats, last: lastChapter(job.id), total: book.chapters }) : undefined;
  // Only administrators see what the models cost, as in the library.
  return Response.json({ status, step, progress, costUsd: user.role === 'admin' ? costUsd : undefined, error, title, feed });
}
