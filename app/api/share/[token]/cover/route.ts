import { readCover } from '@/lib/book/store';
import { sharedJob } from '@/lib/shares';

// Public: the cover of a book behind a live share link.
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const job = sharedJob((await params).token);
  const cover = job ? readCover(job.id) : undefined;
  if (!cover) return Response.json({ error: 'Not found' }, { status: 404 });
  // Short and private, so a revoked link stops serving the cover soon after.
  return new Response(cover, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=300' } });
}
