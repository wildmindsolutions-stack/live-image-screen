import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Shared from '@/components/Shared';

type Props = { params: Promise<{ token: string }> };

/** Lets WhatsApp show the picture under the link. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params;
  const h = await headers();
  const host = h.get('host') ?? 'localhost:3200';
  return {
    title: 'Your photo booth picture',
    robots: { index: false, follow: false },
    metadataBase: new URL(`${/^(localhost|127\.)/.test(host) ? 'http' : 'https'}://${host}`),
    openGraph: { title: 'Your photo booth picture', description: 'Open it to save the picture. The link works for 24 hours.', images: [`/api/shared/${encodeURIComponent(token)}`] },
  };
}

export default async function Page({ params }: Props) {
  return <Shared token={(await params).token} />;
}
