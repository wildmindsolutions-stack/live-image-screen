import { forward } from '@/lib/cloud';
import { engineReady } from '@/lib/comfy';
import { caller } from '@/lib/guard';

export const dynamic = 'force-dynamic';
export const GET = async (req: Request) => (await forward(req)) ?? caller(req).no ?? Response.json({ ready: await engineReady() });
