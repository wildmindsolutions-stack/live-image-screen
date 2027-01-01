import { forward } from '@/lib/cloud';
import { EngineError } from '@/lib/comfy';
import { caller } from '@/lib/guard';
import { InputError, isId, share } from '@/lib/store';

/** Makes the link that opens one picture on another phone. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const sent = await forward(req);
  if (sent) return sent;
  const who = caller(req);
  if (who.no) return who.no;
  const { id } = await params;
  try {
    const token = isId(id) ? await share(id, who.owner) : undefined;
    return token ? Response.json({ token }) : Response.json({ error: 'That picture was already deleted.' }, { status: 404 });
  } catch (e) {
    if (e instanceof InputError) return Response.json({ error: e.message }, { status: 400 });
    if (e instanceof EngineError) return Response.json({ error: 'The AI computer is busy. Try again in a moment.' }, { status: 503 });
    throw e;
  }
}
