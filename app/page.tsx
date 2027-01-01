import { cookies } from 'next/headers';
import Enter from '@/components/Enter';
import Studio from '@/components/Studio';
import { mayEnter, onCloud } from '@/lib/cloud';

export const dynamic = 'force-dynamic';

export default async function Page() {
  if (onCloud && !mayEnter((await cookies()).get('pass')?.value)) return <Enter />;
  return <Studio cloud={onCloud} />;
}
