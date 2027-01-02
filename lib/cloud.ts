import { createHmac, randomUUID } from 'node:crypto';
import { same } from './guard';

/** The website copy on Vercel has BOOTH_URL, the address of the PC that makes the pictures. The PC itself does not. */
const PC = process.env.BOOTH_URL?.replace(/\/+$/, '');
const KEY = process.env.BOOTH_KEY ?? '';
const CODE = process.env.ACCESS_CODE?.trim() ?? '';
export const onCloud = Boolean(PC);

const cookie = (req: Request, name: string) =>
  req.headers.get('cookie')?.split(/;\s*/).find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1);
const setCookie = (req: Request, name: string, value: string) =>
  `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${400 * 24 * 3600}${new URL(req.url).protocol === 'https:' ? '; Secure' : ''}`;
const fail = (error: string, status: number) => Response.json({ error }, { status });
const sameSite = (req: Request) => {
  const origin = req.headers.get('origin');
  return !origin || URL.parse(origin)?.host === req.headers.get('host');
};

const pass = () => createHmac('sha256', KEY).update(`pass:${CODE}`).digest('hex');
/** True when the visitor typed the access code before, or no code is needed. */
export const mayEnter = (passCookie?: string) => !CODE || (passCookie !== undefined && same(passCookie, pass()));

export async function enter(req: Request) {
  if (!sameSite(req)) return fail('Not allowed.', 403);
  const body = await req.json().catch(() => null);
  await new Promise((r) => setTimeout(r, 800)); // Slows down guessing.
  if (!mayEnter() && !same(String(body?.code ?? '').trim(), CODE)) return fail('That code is not right.', 401);
  return new Response(null, { status: 204, headers: { 'Set-Cookie': setCookie(req, 'pass', pass()) } });
}

/** On Vercel: sends the request on to the PC. On the PC: returns nothing, so the route does the work itself. */
export async function forward(req: Request): Promise<Response | undefined> {
  if (!PC) return;
  if (!sameSite(req)) return fail('Not allowed.', 403);
  if (!mayEnter(cookie(req, 'pass'))) return fail('Enter the access code first.', 401);
  const known = cookie(req, 'visitor');
  const visitor = known && /^[0-9a-f-]{36}$/.test(known) ? known : randomUUID();
  const { pathname, search } = new URL(req.url);
  const headers: Record<string, string> = { 'x-booth-key': KEY, 'x-booth-owner': visitor };
  const type = req.headers.get('content-type');
  if (type) headers['content-type'] = type;
  const res = await fetch(PC + pathname + search, {
    method: req.method, headers, cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(25_000),
    body: req.method === 'POST' ? await req.arrayBuffer() : undefined,
  }).catch(() => null);
  // When the PC or its tunnel is off, the tunnel company answers with its own error page.
  const fromApp = res?.headers.get('x-booth') === '1';
  if (!res || !fromApp) return fail('The AI computer is offline right now. Try again later.', 503);
  const out = new Headers({ 'Cache-Control': 'private, no-store' });
  for (const h of ['content-type', 'content-disposition', ...(res.ok && req.method === 'GET' ? ['cache-control'] : [])]) { const v = res.headers.get(h); if (v) out.set(h, v); }
  // Normally the page already did this, see proxy.ts.
  if (!known && req.method === 'POST') out.set('Set-Cookie', setCookie(req, 'visitor', visitor));
  return new Response(res.status === 204 ? null : res.body, { status: res.status, headers: out });
}
