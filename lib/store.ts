import { randomInt, randomUUID } from 'node:crypto';
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { findCharacter } from './characters';
import { EngineError, interrupt, runWorkflow } from './comfy';
import type { Creation } from './types';
import { buildPrompt, buildWorkflow, type Mode, STEPS } from './workflow';

const DATA = path.join(process.cwd(), 'data', 'creations');
export const KEEP_MS = 24 * 60 * 60 * 1000;
const MAX_WAITING = 8;
const MAX_EACH = 3;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
export const isId = (v: unknown): v is string => typeof v === 'string' && UUID.test(v);

type State = { items: Map<string, Creation>; queue: string[]; busy: boolean; promptId?: string; loaded?: Promise<void> };
// Kept on globalThis so it survives hot reloads and is shared by every route.
const g = globalThis as typeof globalThis & { __booth?: State };
const state: State = (g.__booth ??= { items: new Map(), queue: [], busy: false });

const dir = (id: string) => path.join(DATA, id);
const save = (c: Creation) => writeFile(path.join(dir(c.id), 'meta.json'), JSON.stringify(c));

async function load() {
  await mkdir(DATA, { recursive: true });
  for (const id of await readdir(DATA)) {
    if (!isId(id)) continue;
    try {
      const c = JSON.parse(await readFile(path.join(dir(id), 'meta.json'), 'utf8')) as Creation;
      if (c.status === 'queued' || c.status === 'running') {
        c.status = 'error';
        c.error = 'The app was closed before this picture finished.';
      }
      state.items.set(id, c);
    } catch {
      await rm(dir(id), { recursive: true, force: true });
    }
  }
  setInterval(() => void sweep(), 10 * 60_000).unref();
}
const ready = () => (state.loaded ??= load());

async function sweep() {
  const old = Date.now() - KEEP_MS;
  await Promise.all([...state.items.values()].filter((c) => c.createdAt < old).map((c) => drop(c)));
}

const owns = (c: Creation | undefined, owner: string): c is Creation => c !== undefined && (c.owner ?? 'local') === owner;
const view = ({ owner: _, ...c }: Creation): Creation => (c.status === 'queued' ? { ...c, ahead: state.queue.indexOf(c.id) + (state.busy ? 1 : 0) } : c);

/** Every visitor sees only their own pictures. */
export async function list(owner: string) {
  await ready();
  await sweep();
  return [...state.items.values()].filter((c) => owns(c, owner)).sort((a, b) => a.createdAt - b.createdAt).map(view);
}

export async function file(id: string, name: 'photo' | 'result', owner: string) {
  await ready();
  const c = state.items.get(id);
  if (!owns(c, owner) || (name === 'result' && c.status !== 'done')) return;
  return { c, data: await readFile(path.join(dir(id), `${name}.jpg`)) };
}

export class InputError extends Error {}

export async function create(input: { owner: string; photo?: Buffer; sourceId?: string; session: string; characterId: string; mode: Mode }) {
  await ready();
  if (!findCharacter(input.characterId)) throw new InputError('Pick a character first.');
  if (state.queue.length >= MAX_WAITING) throw new InputError('The queue is full. Wait for a picture to finish.');
  const waiting = [...state.items.values()].filter((c) => owns(c, input.owner) && (c.status === 'queued' || c.status === 'running')).length;
  if (waiting >= MAX_EACH) throw new InputError(`You already have ${MAX_EACH} pictures on the way. Wait for one to finish.`);
  const id = randomUUID();
  const target = path.join(dir(id), 'photo.jpg');
  let size: { width: number; height: number };
  if (input.sourceId) {
    const src = state.items.get(input.sourceId);
    if (!owns(src, input.owner)) throw new InputError('That photo was already deleted. Take a new one.');
    await mkdir(dir(id), { recursive: true });
    await copyFile(path.join(dir(src.id), 'photo.jpg'), target);
    size = src;
  } else {
    // Re-encoding checks that it really is a picture, fixes rotation and drops location data.
    const out = await sharp(input.photo, { limitInputPixels: 60_000_000 })
      .rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 94 })
      .toBuffer({ resolveWithObject: true })
      .catch(() => { throw new InputError('That file could not be read as a photo. Use a JPG, PNG or WebP.'); });
    if (Math.min(out.info.width, out.info.height) < 256) throw new InputError('That photo is too small. Use one at least 256 pixels wide.');
    await mkdir(dir(id), { recursive: true });
    await writeFile(target, out.data);
    size = out.info;
  }
  const c: Creation = {
    id, owner: input.owner, session: input.session, characterId: input.characterId, mode: input.mode, status: 'queued',
    createdAt: Date.now(), step: 0, steps: STEPS[input.mode], width: size.width, height: size.height,
  };
  await save(c);
  state.items.set(id, c);
  state.queue.push(id);
  void pump();
  return view(c);
}

/** One picture at a time: a single job already fills the graphics card. */
async function pump() {
  if (state.busy) return;
  state.busy = true;
  try {
    for (let id = state.queue.shift(); id; id = state.queue.shift()) {
      const c = state.items.get(id);
      if (c) await make(c);
    }
  } finally {
    state.busy = false;
    state.promptId = undefined;
  }
}

async function make(c: Creation) {
  c.status = 'running';
  c.startedAt = Date.now();
  try {
    const prompt = buildPrompt(findCharacter(c.characterId)!);
    const png = await runWorkflow({
      photo: await readFile(path.join(dir(c.id), 'photo.jpg')),
      build: (image) => buildWorkflow({ prompt, image, mode: c.mode, seed: randomInt(2 ** 47) }),
      onStart: (promptId) => {
        state.promptId = promptId;
        if (!state.items.has(c.id)) void interrupt(promptId); // Deleted while it was being sent.
      },
      onProgress: (step, steps) => Object.assign(c, { step, steps }),
    });
    if (!state.items.has(c.id)) return;
    const out = await sharp(png).jpeg({ quality: 95, chromaSubsampling: '4:4:4' })
      .withExif({ IFD0: { ImageDescription: 'AI-generated picture', Software: 'Kirdar / Qwen-Image-Edit-2511' } })
      .toBuffer({ resolveWithObject: true });
    await writeFile(path.join(dir(c.id), 'result.jpg'), out.data);
    Object.assign(c, { status: 'done', width: out.info.width, height: out.info.height });
  } catch (e) {
    if (!(e instanceof EngineError)) console.error(e);
    Object.assign(c, { status: 'error', error: e instanceof EngineError ? e.message : 'Something went wrong while making the picture.' });
  }
  c.finishedAt = Date.now();
  if (state.items.has(c.id)) await save(c).catch(() => {});
}

export async function remove(id: string, owner: string) {
  await ready();
  const c = state.items.get(id);
  if (owns(c, owner)) await drop(c);
}

async function drop(c: Creation) {
  const { id } = c;
  state.items.delete(id);
  state.queue = state.queue.filter((q) => q !== id);
  if (c.status === 'running' && state.promptId) await interrupt(state.promptId);
  await rm(dir(id), { recursive: true, force: true, maxRetries: 3 });
}

export async function removeSession(session: string, owner: string) {
  await ready();
  for (const c of [...state.items.values()]) if (c.session === session && owns(c, owner)) await drop(c);
}
