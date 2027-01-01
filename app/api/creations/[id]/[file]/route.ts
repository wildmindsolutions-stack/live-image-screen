import { findCharacter } from '@/lib/characters';
import { forward } from '@/lib/cloud';
import { caller } from '@/lib/guard';
import { file, isId } from '@/lib/store';

export async function GET(req: Request, { params }: { params: Promise<{ id: string; file: string }> }) {
  const sent = await forward(req);
  if (sent) return sent;
  const who = caller(req);
  if (who.no) return who.no;
  const { id, file: name } = await params;
  const found = isId(id) && (name === 'photo' || name === 'result') ? await file(id, name, who.owner).catch(() => undefined) : undefined;
  if (!found) return new Response('Not found', { status: 404 });
  const headers: Record<string, string> = { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-store' };
  if (new URL(req.url).searchParams.has('download')) {
    headers['Content-Disposition'] = `attachment; filename="kirdar-${findCharacter(found.c.characterId)?.id ?? 'picture'}-${id.slice(0, 4)}.jpg"`;
  }
  return new Response(new Uint8Array(found.data), { headers });
}
