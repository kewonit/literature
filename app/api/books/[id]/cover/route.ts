import { readableJob } from '@/lib/access';
import { readCover } from '@/lib/book/store';
import { currentUser } from '@/lib/session';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  const job = readableJob(user, (await params).id);
  const cover = job ? readCover(job.id) : undefined;
  if (!cover) return Response.json({ error: 'Not found' }, { status: 404 });
  return new Response(cover, {
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=31536000, immutable' },
  });
}
