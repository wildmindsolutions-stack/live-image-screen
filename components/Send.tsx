'use client';
import { Mail, MessageCircle, Share2, X } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useRef, useState } from 'react';
import type { Creation } from '@/lib/types';

export type Way = 'whatsapp' | 'email' | 'phone';
/** The app on this PC gives out links to the public website, because other phones can't open localhost. */
const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://live-image-screen.vercel.app';
const TITLE: Record<Way, string> = { whatsapp: 'Send it to WhatsApp', email: 'Send it by email', phone: 'Get it on your phone' };

/** An Indian mobile number may be typed without +91. */
function fullNumber(typed: string) {
  const digits = typed.replace(/\D/g, '').replace(/^0+/, '');
  const full = digits.length === 10 && !typed.trim().startsWith('+') ? `91${digits}` : digits;
  return full.length >= 11 && full.length <= 15 ? full : null;
}

export default function Send({ c, way, cloud, onClose }: { c: Creation; way: Way; cloud: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [link, setLink] = useState('');
  const [qr, setQr] = useState('');
  const [problem, setProblem] = useState('');
  const [to, setTo] = useState('');
  const [file, setFile] = useState<File | null>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);

  useEffect(() => {
    let gone = false;
    (async () => {
      let res: Response | null = null;
      // 503 means the AI is still busy with other pictures, so ask again for a few minutes.
      for (let i = 0; i < 12 && !gone; i++) {
        if (i) await new Promise((r) => setTimeout(r, 3000));
        res = await fetch(`/api/creations/${c.id}/share`, { method: 'POST' }).catch(() => null);
        if (res?.status !== 503) break;
      }
      const body = await res?.json().catch(() => null);
      if (gone) return;
      if (!res?.ok || !body?.token) return setProblem(body?.error ?? 'The link could not be made. Check your internet and try again.');
      const url = `${cloud ? location.origin : SITE}/p/${body.token}`;
      setLink(url);
      if (way === 'phone') setQr(await QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' }));
      // Phones can send the picture itself, not only a link.
      const blob = await fetch(`/api/creations/${c.id}/result`).then((r) => (r.ok ? r.blob() : null), () => null);
      const pic = blob && new File([blob], 'photo-booth.jpg', { type: 'image/jpeg' });
      if (!gone && pic && matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [pic] })) setFile(pic);
    })();
    return () => { gone = true; };
  }, [c.id, cloud, way]);

  const message = `Here is your picture from the photo booth: ${link}\nThe link works for 24 hours.`;
  const number = fullNumber(to);
  const email = /^[^\s@,;?&]+@[^\s@,;?&]+\.[^\s@,;?&]+$/.test(to.trim()) ? to.trim() : null;
  const href = way === 'whatsapp'
    ? number && `https://wa.me/${number}?text=${encodeURIComponent(message)}`
    : email && `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent('Your photo booth picture')}&body=${encodeURIComponent(`Hello!\n\n${message}\n\nThank you for visiting the booth.`)}`;

  return (
    <dialog ref={dialog} className="photo-dialog send-dialog" onClose={onClose} aria-labelledby="send-title">
      <header><h2 id="send-title">{TITLE[way]}</h2><button className="icon" onClick={() => dialog.current?.close()} aria-label="Close"><X /></button></header>
      {problem ? <p role="alert">{problem}</p> : way === 'phone' ? (
        <>
          <div className="qr" role="img" aria-label="QR code that opens the picture" dangerouslySetInnerHTML={{ __html: qr }} />
          {qr && <p className="hint">Scan this with a phone camera to open and save the picture.</p>}
        </>
      ) : (
        <form className="send-form" onSubmit={(e) => { e.preventDefault(); if (href && link) window.open(href, way === 'whatsapp' ? '_blank' : '_self', 'noopener'); }}>
          <label htmlFor="send-to">{way === 'whatsapp' ? 'Mobile number' : 'Email address'}</label>
          <input id="send-to" autoFocus value={to} onChange={(e) => setTo(e.target.value)} type={way === 'whatsapp' ? 'tel' : 'email'} autoComplete="off" placeholder={way === 'whatsapp' ? '+91 98765 43210' : 'name@example.com'} />
          <button className="pill primary" disabled={!href || !link}>{way === 'whatsapp' ? <MessageCircle /> : <Mail />}{way === 'whatsapp' ? 'Open WhatsApp' : 'Open email'}</button>
          <p className="hint">{way === 'whatsapp' ? 'WhatsApp opens with the message ready. Press send there.' : 'Your email app opens with the message ready. Press send there.'}</p>
        </form>
      )}
      {!problem && !link && <p className="hint" role="status">Getting the link ready…</p>}
      {file && <button className="pill" onClick={() => void navigator.share({ files: [file] }).catch(() => {})}><Share2 />Share the picture itself</button>}
      {!problem && <p className="small-print">Anyone with the link can see this picture until it is deleted, 24 hours after it was made.</p>}
    </dialog>
  );
}
