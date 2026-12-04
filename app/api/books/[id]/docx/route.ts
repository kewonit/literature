import { readableJob } from '@/lib/access';
import { bookDocx, fileName } from '@/lib/book/docx';
import { getBook, listChapters } from '@/lib/book/store';
import { currentUser } from '@/lib/session';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  const job = readableJob(user, (await params).id);
  const book = job ? getBook(job.id) : undefined;
  if (!job || !book) return Response.json({ error: 'Not found' }, { status: 404 });
  const title = job.title ?? 'Untitled';
  const file = bookDocx({ title, logline: book.bible?.logline, chapters: listChapters(job.id) });
  return new Response(new Uint8Array(file), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': `attachment; filename="${fileName(title, job.id)}.docx"`,
    },
  });
}
