'use client';
import { Camera, ImageUp, PersonStanding, RefreshCw, X } from 'lucide-react';
import type { Body } from '@/lib/types';
import { bodyIn, loadFinder } from './bodyCheck';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';

export const cameraProblem = (e: unknown) => {
  const name = e instanceof DOMException ? e.name : '';
  if (name === 'NotAllowedError') return 'The camera is blocked. Click the camera icon in the address bar, allow it, then try again.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No camera was found. Plug one in, or upload a photo.';
  if (name === 'NotReadableError') return 'Another app is using the camera. Close it, then try again.';
  return 'The camera could not start. You can upload a photo instead.';
};

/** Camera with countdown, then a review step with the consent tick. Opens on review when given a file.
 * When the photo does not show the whole person, it first asks if they want a full-body photo. */
export default function PhotoDialog({ file, action, onUse, onClose }: {
  file?: File; action: string; onUse: (photo: Blob, body?: Body) => void; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [shot, setShot] = useState<{ blob: Blob; url: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [live, setLive] = useState(false);
  const [shape, setShape] = useState(0.75); // Width divided by height, so the frame shows the whole picture.
  const [count, setCount] = useState(0);
  const [problem, setProblem] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [body, setBody] = useState<Body | 'checking' | undefined>();
  const [full, setFull] = useState(false); // The guest said yes to a full-body photo.
  const [kept, setKept] = useState(false); // The guest said no and keeps this photo.

  const review = useCallback((blob: Blob) => {
    setProblem('');
    setAgreed(false);
    setShot({ blob, url: URL.createObjectURL(blob) });
  }, []);
  const choose = useCallback((f?: File) => {
    if (!f) return;
    if (!f.type.startsWith('image/')) setProblem('That is not a picture. Use a JPG, PNG or WebP.');
    else if (f.size > 15 * 1024 * 1024) setProblem('That photo is too large. Use one under 15 MB.');
    else review(f);
  }, [review]);

  useEffect(() => { dialog.current?.showModal(); loadFinder().catch(() => {}); }, []);
  useEffect(() => choose(file), [file, choose]);
  useEffect(() => () => { if (shot) URL.revokeObjectURL(shot.url); }, [shot]);

  useEffect(() => {
    if (!shot) return;
    let gone = false;
    setKept(false);
    setBody('checking');
    void bodyIn(shot.blob).then((b) => { if (!gone) setBody(b); });
    return () => { gone = true; };
  }, [shot]);
  const asking = shot && (body === 'face' || body === 'half') && !kept;
  const retake = () => { setShot(null); if (file) picker.current?.click(); };

  // The camera is on only while its picture is on screen.
  const cameraOn = !shot && !file;
  useEffect(() => {
    if (!cameraOn) return;
    let stream: MediaStream | undefined;
    let gone = false;
    const el = video.current;
    (async () => {
      try {
        if (!navigator.mediaDevices) throw new Error('no camera support');
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
        if (gone || !el) return stream.getTracks().forEach((t) => t.stop());
        el.srcObject = stream;
        await el.play();
        setProblem('');
        setLive(true);
      } catch (e) {
        if (!gone) setProblem(cameraProblem(e));
      }
    })();
    return () => {
      gone = true;
      setLive(false);
      setCount(0);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [cameraOn, attempt]);

  const capture = useCallback(() => {
    const v = video.current;
    if (!v?.videoWidth) return;
    // Save the whole camera picture, uncut, and mirrored like the camera view, so nothing changes sides.
    const canvas = Object.assign(document.createElement('canvas'), { width: v.videoWidth, height: v.videoHeight });
    const ctx = canvas.getContext('2d')!;
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(v, 0, 0);
    canvas.toBlob((b) => b && review(b), 'image/jpeg', 0.95);
  }, [review]);

  useEffect(() => {
    if (!count) return;
    const t = setTimeout(() => { if (count === 1) capture(); setCount(count - 1); }, 1000);
    return () => clearTimeout(t);
  }, [count, capture]);

  return (
    <dialog ref={dialog} className="photo-dialog" style={{ '--shape': shape } as CSSProperties} onClose={onClose} aria-labelledby="photo-title">
      <header>
        <h2 id="photo-title">{asking ? 'Want a full-body photo?' : shot ? 'Happy with this one?' : full ? 'Take your full-body photo' : 'Take your photo'}</h2>
        <button className="icon" onClick={() => dialog.current?.close()} aria-label="Close"><X /></button>
      </header>

      <div className="frame">
        {shot
          ? <img src={shot.url} alt="Your photo" onLoad={(e) => setShape(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)} onError={() => { setShot(null); setProblem('That photo could not be opened. Use a JPG, PNG or WebP.'); }} />
          : <>
              <video ref={video} playsInline muted data-live={live} onResize={(e) => { const v = e.currentTarget; if (v.videoWidth) setShape(v.videoWidth / v.videoHeight); }} />
              {live && (
                <svg className="guide" viewBox="0 0 300 400" aria-hidden="true">
                  {full
                    ? <path d="M150 22c13 0 22 10 22 25s-9 27-22 27-22-12-22-27 9-25 22-25ZM136 82c-22 4-36 12-39 32l-10 92c-1 12 14 14 17 3l11-62 2 78 5 140c1 16 23 16 24 0l4-118 4 118c1 16 23 16 24 0l5-140 2-78 11 62c3 11 18 9 17-3l-10-92c-3-20-17-28-39-32Z" />
                    : <ellipse cx="150" cy="158" rx="68" ry="90" />}
                </svg>
              )}
              {!live && !problem && <p className="frame-note">{file ? "Choose a photo to continue." : "Starting the camera…"}</p>}
              {count > 0 && <output className="count" key={count} aria-live="assertive">{count}</output>}
            </>}
        {problem && !shot && <p className="frame-note" role="alert">{problem}</p>}
      </div>

      <input ref={picker} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ''; }} />
      {asking ? (
        <>
          <p className="ask-full" role="status">
            <b>{full ? 'We still can’t see all of you.' : body === 'face' ? 'Only your face is in this photo.' : 'Only half of you is in this photo.'}</b>
            With a full-body photo, from head to shoes, your picture gets your real body shape.
          </p>
          <footer>
            <button className="pill" onClick={() => setKept(true)}>No, use this one</button>
            <button className="pill primary" onClick={() => { setFull(true); retake(); }}><PersonStanding />Yes, full body</button>
          </footer>
        </>
      ) : shot ? (
        <>
          <label className="consent">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            <span>This is me, or the person in the photo said yes. I know AI will change this picture.</span>
          </label>
          <footer>
            <button className="pill" onClick={retake}><RefreshCw />{file ? 'Choose another' : 'Retake'}</button>
            <button className="pill primary" disabled={!agreed || body === 'checking'} onClick={() => onUse(shot.blob, body === 'checking' ? undefined : body)}>{body === 'checking' ? 'Checking your photo…' : action}</button>
          </footer>
        </>
      ) : (
        <>
          <p className="hint">{full ? 'Tap the button, then step back until you fit in the outline, from head to shoes. You have 10 seconds.' : 'Look straight at the camera, with your face in the oval and light in front of you.'}</p>
          <footer>
            <button className="pill" onClick={() => picker.current?.click()}><ImageUp />Upload instead</button>
            {problem && !file
              ? <button className="pill primary" onClick={() => { setProblem(''); setAttempt(attempt + 1); }}><RefreshCw />Try again</button>
              : !file && <button className="pill primary" disabled={!live || count > 0} onClick={() => setCount(full ? 10 : 3)}><Camera />Take photo</button>}
          </footer>
        </>
      )}
    </dialog>
  );
}
