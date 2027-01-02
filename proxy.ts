import { type NextRequest, NextResponse } from 'next/server';

/**
 * On the website, gives each visitor their number with the page itself. If the first requests of the page did it,
 * two of them could each get a different number, and a picture would belong to the one that is lost.
 */
export function proxy(req: NextRequest) {
  const res = NextResponse.next();
  if (!process.env.BOOTH_URL) return res;
  const known = req.cookies.get('visitor')?.value;
  const visitor = known && /^[0-9a-f-]{36}$/.test(known) ? known : crypto.randomUUID();
  res.cookies.set('visitor', visitor, { path: '/', httpOnly: true, sameSite: 'lax', maxAge: 400 * 24 * 3600, secure: req.nextUrl.protocol === 'https:' });
  return res;
}

export const config = { matcher: '/' };
