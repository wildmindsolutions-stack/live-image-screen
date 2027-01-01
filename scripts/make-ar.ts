/** Makes the cut-out animals and the moon for the live AR scenes. `node scripts/make-ar.ts [names]` */
import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { runWorkflow } from '../lib/comfy.ts';
import { buildWorkflow } from '../lib/workflow.ts';

const on = (colour: string) => `The whole subject is inside the frame, isolated on a plain flat solid pure ${colour} studio background. No floor, no shadow, no text. Sharp realistic photo.`;
const things: { name: string; key?: 'green' | 'magenta'; prompt: string; seed: number }[] = [
  { name: 'tiger', key: 'green', seed: 5, prompt: `Full body photo of a majestic adult Bengal tiger standing and facing the camera, calm expression, mouth closed, all four paws visible. ${on('green')}` },
  { name: 'peacock', key: 'magenta', seed: 5, prompt: `Full body photo of an Indian peacock facing the camera with its tail feathers fully fanned out in a complete round half circle. The peacock is small in the frame, with wide empty space on the left, right and top. ${on('magenta')}` },
  { name: 'dinosaur', key: 'magenta', seed: 5, prompt: `Full body photo of a realistic friendly Tyrannosaurus rex with brown and olive scales, standing and turned three-quarters towards the left, looking at the camera. ${on('magenta')}` },
  { name: 'astronaut', key: 'green', seed: 5, prompt: `Full body photo of an astronaut in a plain white space suit with a closed gold mirror visor, waving with one hand, blank patches. ${on('green')}` },
  { name: 'moon', seed: 5, prompt: 'Realistic photo from the surface of the Moon, grey dusty ground with small craters in the lower third, black starry sky, large blue Earth in the upper right. Nobody is there. No text.' },
];
await mkdir('public/ar', { recursive: true });
const only = process.argv.slice(2);
/** Removes loose bits, such as feather tips that lost their stem with the background. */
function keepLargest(data: Buffer, w: number, h: number) {
  const part = new Int32Array(w * h);
  const sizes = [0];
  for (let start = 0; start < part.length; start++) {
    if (part[start] || data[start * 4 + 3] < 90) continue;
    const id = sizes.push(0) - 1;
    const todo = [start];
    part[start] = id;
    while (todo.length) {
      const i = todo.pop()!;
      sizes[id]++;
      const x = i % w;
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j >= 0 && j < part.length && !part[j] && data[j * 4 + 3] >= 90) { part[j] = id; todo.push(j); }
      }
    }
  }
  const big = sizes.indexOf(Math.max(...sizes));
  // Soft edges belong to the nearest solid part within three pixels.
  for (let i = 0; i < part.length; i++) {
    if (part[i] === big || !data[i * 4 + 3]) continue;
    let near = false;
    if (!part[i]) for (let y = -3; y <= 3 && !near; y++) for (let x = -3; x <= 3 && !near; x++) near = part[i + y * w + x] === big;
    if (!near) data[i * 4 + 3] = 0;
  }
}

for (const t of things) {
  if (only.length && !only.includes(t.name)) continue;
  const png = await runWorkflow({ build: () => buildWorkflow({ prompt: t.prompt, mode: 'fast', seed: t.seed }) });
  let img = sharp(png);
  if (t.key) {
    const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const keyAt = (i: number) => (t.key === 'green' ? data[i + 1] - Math.max(data[i], data[i + 2]) : Math.min(data[i], data[i + 2]) - data[i + 1]);
    // Measured against brightness, so shadows on the background go too. The top left corner is always background.
    const ratio = (i: number) => keyAt(i) / Math.max(30, data[i], data[i + 1], data[i + 2]);
    const full = ratio((12 * info.width + 12) * 4);
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
      const key = keyAt(i);
      const k = Math.min(1, Math.max(0, (ratio(i) / full - 0.25) / 0.45));
      data[i + 3] = Math.round(255 * (1 - k * k * (3 - 2 * k)));
      // Take the background colour out of soft edges.
      if (key > 0) { if (t.key === 'green') data[i + 1] = g - key; else { data[i] = r - key; data[i + 2] = b - key; } }
    }
    // Feathers let the background colour through, which turns them purple. Peacocks are green.
    if (t.name === 'peacock') for (let i = 0; i < data.length * 0.82; i += 4) if (data[i] > data[i + 1]) [data[i], data[i + 1]] = [data[i + 1] * 0.85, data[i] * 0.92];
    keepLargest(data, info.width, info.height);
    img = sharp(await sharp(data, { raw: info }).png().toBuffer()).trim({ threshold: 8 });
  }
  await writeFile(`public/ar/${t.name}.webp`, await img.webp({ quality: 86, alphaQuality: 90 }).toBuffer());
  console.log('made', t.name);
}
