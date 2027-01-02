import { forward } from '@/lib/cloud';
import { engineExpected } from '@/lib/comfy';
import { caller } from '@/lib/guard';
import { BODIES } from '@/lib/types';
import { create, InputError, isId, list, removeSession } from '@/lib/store';

export const dynamic = 'force-dynamic';
const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function GET(req: Request) {
  const sent = await forward(req);
  if (sent) return sent;
  const who = caller(req);
  return who.no ?? Response.json(await list(who.owner, Number(new URL(req.url).searchParams.get('from')) || 0));
}

export async function POST(req: Request) {
  const sent = await forward(req);
  if (sent) return sent;
  const who = caller(req);
  if (who.no) return who.no;
  if (Number(req.headers.get('content-length')) > 16 * 1024 * 1024) return fail('That photo is too large. Use one under 15 MB.', 413);
  const form = await req.formData().catch(() => null);
  if (!form) return fail('The photo did not arrive. Try again.', 400);
  const photo = form.get('photo');
  const sourceId = form.get('sourceId');
  const session = form.get('session');
  const id = form.get('id');
  if (!isId(session) || !(photo instanceof File || isId(sourceId))) return fail('Add a photo first.', 400);
  if (!(await engineExpected())) return fail('The AI engine is off, so pictures can’t be made right now.', 503);
  try {
    const c = await create({
      id: isId(id) ? id : undefined,
      owner: who.owner,
      session,
      ...(photo instanceof File ? { photo: Buffer.from(await photo.arrayBuffer()) } : { sourceId: sourceId as string }),
      characterId: String(form.get('characterId')),
      idea: typeof form.get('idea') === 'string' ? String(form.get('idea')).slice(0, 400) : undefined,
      body: BODIES.find((b) => b === form.get('body')),
      mode: form.get('mode') === 'detailed' ? 'detailed' : 'fast',
    });
    return Response.json(c, { status: 201 });
  } catch (e) {
    if (e instanceof InputError) return fail(e.message, 400);
    throw e;
  }
}

export async function DELETE(req: Request) {
  const sent = await forward(req);
  if (sent) return sent;
  const who = caller(req);
  if (who.no) return who.no;
  const session = new URL(req.url).searchParams.get('session');
  if (!isId(session)) return fail('Nothing to delete.', 400);
  await removeSession(session, who.owner);
  return new Response(null, { status: 204 });
}
