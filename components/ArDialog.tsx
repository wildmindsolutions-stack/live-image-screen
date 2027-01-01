'use client';
import type { ImageSegmenter } from '@mediapipe/tasks-vision';
import { Camera, RefreshCw, SwitchCamera, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { H, type Scene, scenes, W } from './arScenes';
import { cameraProblem } from './PhotoDialog';

const VISION = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';
const M = 256; // The size the cut-out model works at.

/** Finds the people in the picture, on this device. Nothing is sent anywhere. */
async function loadCutter() {
  const { FilesetResolver, ImageSegmenter } = await import('@mediapipe/tasks-vision');
  const files = await FilesetResolver.forVisionTasks(VISION);
  const make = (delegate: 'GPU' | 'CPU') => ImageSegmenter.createFromOptions(files, { baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'VIDEO', outputConfidenceMasks: true, outputCategoryMask: false });
  return make('GPU').catch(() => make('CPU'));
}
const canvas = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: w, height: h });

/** Live camera with animals and snow around the guests, then a review step. */
export default function ArDialog({ onUse, onClose }: { onUse: (photo: Blob, scene: string) => Promise<string | undefined>; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const screen = useRef<HTMLCanvasElement>(null);
  const [scene, setScene] = useState<Scene>(scenes[0]);
  const current = useRef(scene);
  current.current = scene;
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [attempt, setAttempt] = useState(0);
  const [live, setLive] = useState(false);
  const [cutter, setCutter] = useState<'loading' | 'on' | 'off'>('loading');
  const [count, setCount] = useState(0);
  const [problem, setProblem] = useState('');
  const [shot, setShot] = useState<{ blob: Blob; url: string; scene: string } | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => { dialog.current?.showModal(); }, []);
  useEffect(() => () => { if (shot) URL.revokeObjectURL(shot.url); }, [shot]);

  // The cut-out model stays loaded while the dialog is open.
  const segmenter = useRef<ImageSegmenter | null>(null);
  useEffect(() => {
    let gone = false;
    loadCutter().then((s) => { if (gone) return s.close(); segmenter.current = s; setCutter('on'); }, (e) => { console.warn('AR cut-out is off:', e); if (!gone) setCutter('off'); });
    return () => { gone = true; segmenter.current?.close(); segmenter.current = null; };
  }, []);

  const cameraOn = !shot;
  useEffect(() => {
    if (!cameraOn) return;
    let stream: MediaStream | undefined;
    let gone = false;
    let frame = 0;
    const video = Object.assign(document.createElement('video'), { muted: true, playsInline: true });
    const art: Record<string, HTMLImageElement> = {};
    for (const name of new Set(scenes.flatMap((s) => s.art))) art[name] = Object.assign(new Image(), { src: `/ar/${name}.webp` });

    const view = canvas(W, H); const v = view.getContext('2d')!;
    const small = canvas(M, M); const sm = small.getContext('2d', { willReadFrequently: true })!;
    const mask = canvas(M, M); const m = mask.getContext('2d')!;
    const people = canvas(W, H); const p = people.getContext('2d')!;
    const pixels = m.createImageData(M, M);
    let hasMask = false;
    let lastTime = -1;

    const draw = () => {
      frame = requestAnimationFrame(draw);
      const ctx = screen.current?.getContext('2d');
      if (!ctx || !video.videoWidth) return;
      const now = performance.now();
      // The 3:4 middle of the camera picture, like a mirror when it is the front camera.
      const cw = Math.min(video.videoWidth, video.videoHeight * 0.75);
      const ch = cw / 0.75;
      v.save();
      if (facing === 'user') { v.translate(W, 0); v.scale(-1, 1); }
      v.drawImage(video, (video.videoWidth - cw) / 2, (video.videoHeight - ch) / 2, cw, ch, 0, 0, W, H);
      v.restore();

      const s = current.current;
      if (segmenter.current && video.currentTime !== lastTime) {
        lastTime = video.currentTime;
        sm.drawImage(view, 0, 0, M, M);
        segmenter.current.segmentForVideo(small, now, (r) => {
          const conf = r.confidenceMasks?.[0]?.getAsFloat32Array();
          if (!conf || conf.length !== M * M) return;
          for (let i = 0; i < conf.length; i++) {
            const k = Math.min(1, Math.max(0, (conf[i] - 0.3) / 0.4));
            // Mixed with the frame before, so the edge does not flicker.
            pixels.data[i * 4 + 3] = hasMask ? pixels.data[i * 4 + 3] * 0.35 + k * 255 * 0.65 : k * 255;
          }
          m.putImageData(pixels, 0, 0);
          hasMask = true;
        });
      }

      const t = now / 1000;
      const room = s.room && hasMask ? art[s.room] : undefined;
      if (room?.naturalWidth) ctx.drawImage(room, 0, 0, W, H);
      else ctx.drawImage(view, 0, 0);
      if (hasMask && (s.behind || room)) {
        s.behind?.(ctx, t, art);
        p.globalCompositeOperation = 'source-over';
        p.clearRect(0, 0, W, H);
        p.drawImage(mask, 0, 0, W, H);
        p.globalCompositeOperation = 'source-in';
        p.drawImage(view, 0, 0);
        ctx.drawImage(people, 0, 0);
      }
      s.front?.(ctx, t, art);
    };

    (async () => {
      try {
        if (!navigator.mediaDevices) throw new Error('no camera support');
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
        if (gone) return stream.getTracks().forEach((x) => x.stop());
        video.srcObject = stream;
        await video.play();
        setProblem('');
        setLive(true);
        draw();
      } catch (e) {
        if (!gone) setProblem(cameraProblem(e).replace(' You can upload a photo instead.', '').replace(', or upload a photo', ''));
      }
    })();
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      setLive(false);
      setCount(0);
      stream?.getTracks().forEach((x) => x.stop());
    };
  }, [cameraOn, facing, attempt]);

  useEffect(() => {
    if (!count) return;
    const t = setTimeout(() => {
      if (count === 1) screen.current?.toBlob((blob) => { if (blob) { setAgreed(false); setProblem(''); setShot({ blob, url: URL.createObjectURL(blob), scene: current.current.name }); } }, 'image/jpeg', 0.93);
      setCount(count - 1);
    }, 1000);
    return () => clearTimeout(t);
  }, [count]);

  const keep = async () => {
    if (!shot) return;
    setSaving(true);
    const failed = await onUse(shot.blob, shot.scene);
    if (failed) { setProblem(failed); setSaving(false); }
  };

  return (
    <dialog ref={dialog} className="photo-dialog ar-dialog" onClose={onClose} aria-labelledby="ar-title">
      <header>
        <h2 id="ar-title">{shot ? 'Happy with this one?' : 'Live AR'}</h2>
        <button className="icon" onClick={() => dialog.current?.close()} aria-label="Close"><X /></button>
      </header>
      <div className="frame">
        {shot ? <img src={shot.url} alt="Your AR photo" /> : (
          <>
            <canvas ref={screen} width={W} height={H} data-live={live} role="img" aria-label={`Live camera with the scene ${scene.name}`} />
            {!live && !problem && <p className="frame-note">Starting the camera…</p>}
            {live && cutter === 'loading' && <p className="ar-note" role="status">Loading the scene…</p>}
            {live && <button className="icon ar-flip" onClick={() => setFacing(facing === 'user' ? 'environment' : 'user')} aria-label="Use the other camera" title="Use the other camera"><SwitchCamera /></button>}
            {count > 0 && <output className="count" key={count} aria-live="assertive">{count}</output>}
          </>
        )}
        {problem && !shot && <p className="frame-note" role="alert">{problem}</p>}
      </div>
      {shot ? (
        <>
          <label className="consent">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            <span>Everyone in the photo said yes. It is stored on the booth’s computer and deleted after 24 hours.</span>
          </label>
          {problem && <p className="ar-problem" role="alert">{problem}</p>}
          <footer>
            <button className="pill" onClick={() => { setShot(null); setProblem(''); }}><RefreshCw />Retake</button>
            <button className="pill primary" disabled={!agreed || saving} onClick={keep}>{saving ? 'Saving…' : 'Use this photo'}</button>
          </footer>
        </>
      ) : (
        <>
          <div className="strip ar-scenes" role="group" aria-label="Choose a scene">
            {scenes.map((s) => <button key={s.id} aria-pressed={s.id === scene.id} onClick={() => setScene(s)}>{s.name}</button>)}
          </div>
          {live && cutter === 'off' && <p className="hint">This device can’t place things behind you, so some scenes show less.</p>}
          <footer>
            {problem
              ? <button className="pill primary" onClick={() => { setProblem(''); setAttempt(attempt + 1); }}><RefreshCw />Try again</button>
              : <button className="pill primary" disabled={!live || count > 0} onClick={() => setCount(3)}><Camera />Take photo</button>}
          </footer>
        </>
      )}
    </dialog>
  );
}
