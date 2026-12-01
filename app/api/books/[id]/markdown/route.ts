import { readableJob } from '@/lib/access';
import { getBook, listChapters } from '@/lib/book/store';
import { currentUser } from '@/lib/session';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  const job = readableJob(user, (await params).id);
  if (!job || !getBook(job.id)) return Response.json({ error: 'Not found' }, { status: 404 });
  const title = job.title ?? 'Untitled';
  const body = [`# ${title}`, ...listChapters(job.id).map(chapter => `## ${chapter.index}. ${chapter.title}\n\n${chapter.text}`)].join('\n\n');
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || job.id;
  return new Response(`${body}\n`, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Content-Disposition': `attachment; filename="${slug}.md"`,
    },
  });
}
