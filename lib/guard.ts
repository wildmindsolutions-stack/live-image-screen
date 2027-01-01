import { createHmac, timingSafeEqual } from 'node:crypto';

const KEY = process.env.BOOTH_KEY ?? '';
export const same = (a: string, b: string) => {
  const hash = (s: string) => createHmac('sha256', 'compare').update(s).digest();
  return timingSafeEqual(hash(a), hash(b));
};

type Caller = { owner: string; no?: undefined } | { no: Response };

/**
 * Who is asking? Runs on the PC that makes the pictures.
 * - The website on Vercel proves itself with BOOTH_KEY and says which visitor it is asking for.
 * - Without the key, only this PC's own page is allowed, not another website open in the same browser.
 */
export function caller(req: Request): Caller {
  const key = req.headers.get('x-booth-key');
  const owner = req.headers.get('x-booth-owner') ?? '';
  if (key !== null) {
    if (KEY.length >= 32 && same(key, KEY) && /^[0-9a-f-]{36}$/.test(owner)) return { owner };
  } else {
    const host = req.headers.get('host') ?? '';
    const origin = req.headers.get('origin');
    const tunnelled = req.headers.has('cf-ray') || req.headers.has('cf-connecting-ip');
    if (!tunnelled && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) && (!origin || origin === `http://${host}`)) return { owner: 'local' };
  }
  return { no: Response.json({ error: 'Not allowed.' }, { status: 403 }) };
}
