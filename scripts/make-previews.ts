/** Makes the card pictures from AI-made people. `node scripts/make-previews.ts [character ids]` */
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { characters } from '../lib/characters.ts';
import { runWorkflow } from '../lib/comfy.ts';
import { buildPrompt, buildWorkflow } from '../lib/workflow.ts';

const people = [
  { file: 'scripts/people/man.jpg', prompt: 'Casual photo of a friendly 30 year old Indian man with short black hair and a trimmed beard, slight smile, plain blue t-shirt, standing in a bright office, facing the camera, waist-up, soft natural light, realistic skin' },
  { file: 'scripts/people/woman.jpg', prompt: 'Casual photo of a friendly 28 year old Indian woman with long dark wavy hair, slight smile, plain green t-shirt, standing in a bright living room, facing the camera, waist-up, soft natural light, realistic skin' },
];
await mkdir('scripts/people', { recursive: true });
for (const p of people) {
  if (existsSync(p.file)) continue;
  const png = await runWorkflow({ build: () => buildWorkflow({ prompt: p.prompt, mode: 'fast', seed: 21 }) });
  await writeFile(p.file, await sharp(png).jpeg({ quality: 94 }).toBuffer());
  console.log('made', p.file);
}
const only = process.argv.slice(2);
for (const [i, c] of characters.entries()) {
  if (only.length && !only.includes(c.id)) continue;
  const t = Date.now();
  const photo = await readFile(people[i % 2].file);
  const png = await runWorkflow({ photo, build: (image) => buildWorkflow({ prompt: buildPrompt(c), image, mode: 'fast', seed: 7 }) });
  await writeFile(`public/characters/${c.id}.webp`, await sharp(png).resize({ width: 640 }).webp({ quality: 84 }).toBuffer());
  console.log(c.id, `${((Date.now() - t) / 1000).toFixed(1)}s`);
}
