import { forward } from '@/lib/cloud';
import { caller } from '@/lib/guard';
import { isId, shared } from '@/lib/store';

/** One shared picture, for anyone who has its secret link. */
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const sent = await forward(req);
  if (sent) return sent;
  const who = caller(req);
  if (who.no) return who.no;
  const { token } = await params;
  const found = isId(token) ? await shared(token).catch(() => undefined) : undefined;
  if (!found) return new Response('Not found', { status: 404 });
  const headers: Record<string, string> = { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' };
  if (new URL(req.url).searchParams.has('download')) headers['Content-Disposition'] = `attachment; filename="photo-booth-${token.slice(0, 4)}.jpg"`;
  return new Response(new Uint8Array(found.data), { headers });
}
