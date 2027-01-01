import { forward } from '@/lib/cloud';
import { caller } from '@/lib/guard';
import { isId, remove } from '@/lib/store';

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const sent = await forward(req);
  if (sent) return sent;
  const who = caller(req);
  if (who.no) return who.no;
  const { id } = await params;
  if (isId(id)) await remove(id, who.owner);
  return new Response(null, { status: 204 });
}
