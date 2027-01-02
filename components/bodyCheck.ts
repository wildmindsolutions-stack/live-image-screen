'use client';
import type { PoseLandmarker } from '@mediapipe/tasks-vision';
import type { Body } from '@/lib/types';

export const VISION = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task';

let finder: Promise<PoseLandmarker> | undefined;
/** Loads the body finder once. It runs on this device, and no photo is sent anywhere for it. */
export function loadFinder() {
  finder ??= (async () => {
    const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision');
    return PoseLandmarker.createFromOptions(await FilesetResolver.forVisionTasks(VISION), { baseOptions: { modelAssetPath: MODEL, delegate: 'CPU' }, runningMode: 'IMAGE', numPoses: 1 });
  })();
  finder.catch(() => { finder = undefined; }); // Tries again with the next photo.
  return finder;
}

/** How much of the person a photo shows. Without an answer in time nobody is asked anything, and the AI computer looks itself. */
export async function bodyIn(photo: Blob, limitMs = 6000): Promise<Body | undefined> {
  const look = async () => {
    const [found, picture] = await Promise.all([loadFinder(), createImageBitmap(photo)]);
    const k = Math.min(1, 1024 / Math.max(picture.width, picture.height));
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(picture.width * k), height: Math.round(picture.height * k) });
    canvas.getContext('2d')!.drawImage(picture, 0, 0, canvas.width, canvas.height);
    picture.close();
    const points = found.detect(canvas).landmarks[0];
    if (!points) return;
    const seen = (i: number) => points[i].visibility > 0.5 && points[i].y > 0 && points[i].y < 0.995 && points[i].x > 0 && points[i].x < 1;
    if (seen(0) && [27, 28].some((i) => seen(i) && points[i].y < 0.975)) return 'full' as const; // The nose and an ankle, with some room below it.
    const shoulders = (points[11].y + points[12].y) / 2;
    // The room below the shoulders, measured in nose-to-shoulder lengths.
    return (seen(11) || seen(12)) && (1 - shoulders) / Math.max(shoulders - points[0].y, 0.01) > 0.9 ? ('half' as const) : ('face' as const);
  };
  const late = new Promise<undefined>((ok) => setTimeout(ok, limitMs));
  return Promise.race([look(), late]).catch((e) => { console.warn('The photo could not be checked:', e); return undefined; });
}
