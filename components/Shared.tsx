'use client';
import { Download } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import Mask from './Mask';

/** The page a guest sees after opening their link or scanning the QR code. */
export default function Shared({ token }: { token: string }) {
  const [gone, setGone] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  const src = `/api/shared/${encodeURIComponent(token)}`;
  // The picture can fail before React is ready to hear about it.
  useEffect(() => { if (img.current?.complete && !img.current.naturalWidth) setGone(true); }, []);
  return (
    <div className="shared">
      <p className="shared-brand"><Mask size={26} />Kirdar</p>
      {gone ? (
        <>
          <h1>This picture can’t be opened</h1>
          <p>Pictures are deleted after 24 hours. If yours is newer, the AI computer may be offline, so try again later.</p>
          <a className="pill primary" href="/">Make a new picture</a>
        </>
      ) : (
        <>
          <img ref={img} src={src} alt="Your photo booth picture" onError={() => setGone(true)} />
          <a className="pill primary" href={`${src}?download=1`}><Download />Save picture</a>
          <p className="small-print">It is deleted 24 hours after it was made, so save it now.</p>
          <a className="pill" href="/">Make your own</a>
        </>
      )}
    </div>
  );
}
