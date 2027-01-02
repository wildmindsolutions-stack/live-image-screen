import { randomInt, randomUUID } from 'node:crypto';
import { access, copyFile, mkdir, readdir, readFile, rename, rm, statfs, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { findCharacter } from './characters';
import { bodyIn, buildIn, describe, explain, moodFor, ideaIsFine, pictureIsFine } from './check';
import { engineIdle, EngineError, freeMemory, interrupt, runWorkflow } from './comfy';
import type { Body, Creation } from './types';
import { buildIdeaPrompt, buildPrompt, buildWorkflow, faceWear, type Mode, STEPS, wantsRealFace } from './workflow';

const DATA = path.join(process.cwd(), process.env.DATA_DIR ?? 'data', 'creations');
const MAX_WAITING = 8;
const MAX_EACH = 3;
/** Pictures stay until someone deletes them, so new ones stop before the disk is full. */
const MIN_FREE = 5 * 1024 ** 3;
const MAX_TRIES = 2;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
export const isId = (v: unknown): v is string => typeof v === 'string' && UUID.test(v);

type State = { items: Map<string, Creation>; queue: string[]; busy: boolean; promptId?: string; loaded?: Promise<void>; links?: Map<string, Promise<string | undefined>>; arriving?: Map<string, Promise<Creation>> };
// Kept on globalThis so it survives hot reloads and is shared by every route.
const g = globalThis as typeof globalThis & { __booth?: State };
const state: State = (g.__booth ??= { items: new Map(), queue: [], busy: false });

const dir = (id: string) => path.join(DATA, id);
/** Written beside the old file and then swapped, so a power cut cannot leave half a file. */
async function save(c: Creation) {
  const file = path.join(dir(c.id), 'meta.json');
  await writeFile(`${file}.new`, JSON.stringify(c));
  await rename(`${file}.new`, file);
}

async function load() {
  await mkdir(DATA, { recursive: true });
  const unfinished: Creation[] = [];
  for (const id of await readdir(DATA)) {
    if (!isId(id)) continue;
    try {
      const c = JSON.parse(await readFile(path.join(dir(id), 'meta.json'), 'utf8')) as Creation;
      if (c.status === 'queued' || c.status === 'running') {
        if ((c.tries ?? 0) < MAX_TRIES) unfinished.push(Object.assign(c, { status: 'queued', step: 0 }));
        else Object.assign(c, { status: 'error', error: 'The app stopped while making this picture.' });
      }
      state.items.set(id, c);
    } catch (e) {
      // Without this file the photo never fully arrived. In any other case the picture is left alone.
      if (await access(path.join(dir(id), 'meta.json')).then(() => false, (x) => x.code === 'ENOENT')) await rm(dir(id), { recursive: true, force: true });
      else console.error(`Picture ${id} could not be read:`, e);
    }
  }
  // The queue goes on where it was when the app or the PC stopped.
  state.queue.push(...unfinished.filter((c) => state.items.has(c.id)).sort((a, b) => a.createdAt - b.createdAt).map((c) => c.id));
  if (state.queue.length) console.log(`Going on with ${state.queue.length} waiting picture(s).`);
  void pump();
}
const ready = () => (state.loaded ??= load());
export const resume = ready;

const owns = (c: Creation | undefined, owner: string): c is Creation => c !== undefined && (c.owner ?? 'local') === owner;
const view = ({ owner: _, share: __, ...c }: Creation): Creation => (c.status === 'queued' ? { ...c, ahead: state.queue.indexOf(c.id) + (state.busy ? 1 : 0) } : c);

/** Every visitor sees only their own pictures. With `from`, only the ones made since that time. */
export async function list(owner: string, from = 0) {
  await ready();
  return [...state.items.values()].filter((c) => owns(c, owner) && c.createdAt >= from).sort((a, b) => a.createdAt - b.createdAt).map(view);
}

export async function file(id: string, name: 'photo' | 'result', owner: string, small = false) {
  await ready();
  const c = state.items.get(id);
  if (!owns(c, owner) || (name === 'result' && c.status !== 'done')) return;
  const data = await readFile(path.join(dir(id), `${name}.jpg`));
  return { c, data: small ? await sharp(data).resize({ width: 240, height: 240, fit: 'outside', withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer() : data };
}

export class InputError extends Error {}

type Input = { id?: string; owner: string; photo?: Buffer; sourceId?: string; session: string; characterId: string; idea?: string; body?: Body; mode: Mode };

/** The page picks the id, so when it sends the same picture twice over a weak connection, only one is made. */
export async function create(input: Input): Promise<Creation> {
  await ready();
  const id = input.id ?? randomUUID();
  const c = state.items.get(id);
  if (c) {
    if (!owns(c, input.owner)) throw new InputError('Something went wrong. Try again.');
    return view(c);
  }
  const arriving = (state.arriving ??= new Map());
  const key = `${input.owner} ${id}`;
  let adding = arriving.get(key);
  if (!adding) {
    adding = add(id, input).finally(() => arriving.delete(key));
    arriving.set(key, adding);
  }
  return adding;
}

async function add(id: string, input: Input): Promise<Creation> {
  const ar = input.characterId === 'ar';
  // One line of plain text, without quotes or brackets that could confuse the AI.
  const idea = ar || input.characterId === 'custom' ? input.idea?.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}\p{P}\p{Zs}]|["“”<>{}|\\]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 300) : undefined;
  if (ar ? !input.photo : idea !== undefined ? idea.length < 3 : !findCharacter(input.characterId)) throw new InputError('Type an idea or pick a character first.');
  const disk = await statfs(DATA).catch(() => null);
  if (disk && disk.bavail * disk.bsize < MIN_FREE) throw new InputError('The booth’s computer has no space left for new pictures. Please tell the person who runs it.');
  if (!ar && state.queue.length >= MAX_WAITING) throw new InputError('The queue is full. Wait for a picture to finish.');
  const waiting = [...state.items.values()].filter((c) => owns(c, input.owner) && (c.status === 'queued' || c.status === 'running')).length;
  if (!ar && waiting >= MAX_EACH) throw new InputError(`You already have ${MAX_EACH} pictures on the way. Wait for one to finish.`);
  const target = path.join(dir(id), 'photo.jpg');
  let size: { width: number; height: number };
  let body = input.body;
  if (input.sourceId) {
    const src = state.items.get(input.sourceId);
    if (!owns(src, input.owner)) throw new InputError('That photo was already deleted. Take a new one.');
    await mkdir(dir(id), { recursive: true });
    await copyFile(path.join(dir(src.id), 'photo.jpg'), target);
    size = src;
    body = src.body;
  } else {
    // Re-encoding checks that it really is a picture, fixes rotation and drops location data.
    const out = await sharp(input.photo, { limitInputPixels: 60_000_000 })
      .rotate().resize({ width: 2048, height: 2048, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 94 })
      .toBuffer({ resolveWithObject: true })
      .catch(() => { throw new InputError('That file could not be read as a photo. Use a JPG, PNG or WebP.'); });
    if (Math.min(out.info.width, out.info.height) < 256) throw new InputError('That photo is too small. Use one at least 256 pixels wide.');
    await mkdir(dir(id), { recursive: true });
    await writeFile(target, out.data);
    size = out.info;
  }
  const c: Creation = {
    id, owner: input.owner, session: input.session, characterId: input.characterId, idea, body, mode: input.mode, status: ar ? 'done' : 'queued',
    createdAt: Date.now(), step: 0, steps: STEPS[input.mode], ...(ar ? { width: size.width, height: size.height } : { width: 2, height: 3 }), // The shape of a full-body picture, until the picture is done.
  };
  if (ar) await copyFile(target, path.join(dir(id), 'result.jpg')); // Already finished on the guest's screen.
  await save(c);
  state.items.set(id, c);
  if (ar) return view(c);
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

/** The AI said no. Trying again would not change that. */
class Refused extends EngineError {}

/** Makes the picture, and tries once more when something went wrong. */
async function make(c: Creation) {
  const wanted = () => state.items.has(c.id);
  for (let problem: unknown; wanted();) {
    if (problem instanceof Refused || (c.tries ?? 0) >= MAX_TRIES) {
      Object.assign(c, { status: 'error', error: problem instanceof EngineError ? problem.message : 'Something went wrong while making the picture.' });
      break;
    }
    Object.assign(c, { status: 'running', startedAt: Date.now(), step: 0, tries: (c.tries ?? 0) + 1 });
    try {
      await save(c);
      if (problem) await freeMemory();
      await engineIdle(wanted);
      await attempt(c);
      break;
    } catch (e) {
      if (wanted() && !(e instanceof Refused)) console.error(`Picture ${c.id.slice(0, 8)}, try ${c.tries}:`, e instanceof EngineError ? e.message : e);
      problem = e;
    }
  }
  c.finishedAt = Date.now();
  if (wanted()) await save(c).catch(() => {});
}

async function attempt(c: Creation) {
  const onStart = (promptId: string) => {
    state.promptId = promptId;
    if (!state.items.has(c.id)) void interrupt(promptId); // Deleted while it was being sent.
  };
  if (c.idea && !(await ideaIsFine(c.idea, { onStart }))) throw new Refused('That idea doesn’t suit a family photo booth. Try a different one.');
  if (!state.items.has(c.id)) return;
  const photo = await readFile(path.join(dir(c.id), 'photo.jpg'));
  const preset = findCharacter(c.characterId);
  const mood = c.idea ? await moodFor(c.idea, { onStart }) : preset!.mood;
  const who = await describe(photo, { onStart });
  const body = (c.body ??= await bodyIn(photo, { onStart }));
  const guest = { who, body, build: body === 'full' ? await buildIn(photo, { onStart }) : undefined };
  const scene = c.idea && (await explain(c.idea, { onStart }));
  const prompt = c.idea ? buildIdeaPrompt(c.idea, scene!, guest, mood) : buildPrompt(preset!, guest);
  if (!state.items.has(c.id)) return;
  const png = await runWorkflow({
    photo,
    build: (image) => buildWorkflow({ prompt, image, mode: c.mode, seed: randomInt(2 ** 47), realFace: wantsRealFace(c.idea ?? preset!), mood, body, face: scene ? faceWear(scene) : preset?.face }),
    onStart,
    onProgress: (step, steps) => Object.assign(c, { step, steps }),
  });
  if (!state.items.has(c.id)) return;
  if (c.idea && !(await pictureIsFine(png, { onStart }))) throw new Refused('That picture didn’t turn out right for a family photo booth. Try a different idea.');
  if (!state.items.has(c.id)) return;
  const out = await sharp(png).jpeg({ quality: 95, chromaSubsampling: '4:4:4' })
    .withExif({ IFD0: { ImageDescription: 'AI-generated picture', Software: 'Kirdar / FLUX.2 Klein 4B, Qwen-Image-Edit-2511' } })
    .toBuffer({ resolveWithObject: true });
  await writeFile(path.join(dir(c.id), 'result.jpg'), out.data);
  Object.assign(c, { status: 'done', width: out.info.width, height: out.info.height });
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

/** Makes the secret link for one finished picture. It stops working when the picture is deleted. */
export async function share(id: string, owner: string) {
  await ready();
  const c = state.items.get(id);
  if (!owns(c, owner) || c.status !== 'done') return;
  if (c.share) return c.share;
  // One check per picture, however often the page asks. It goes on while the page waits and asks again.
  const links = (state.links ??= new Map());
  let making = links.get(id);
  if (!making) {
    making = makeLink(c).finally(() => links.delete(id));
    making.catch(() => {}); // The page may have stopped waiting.
    links.set(id, making);
  }
  return Promise.race([making, new Promise<never>((_, no) => setTimeout(() => no(new EngineError('The AI computer is busy.')), 15_000).unref())]);
}

async function makeLink(c: Creation) {
  // AR photos have not been seen by the AI yet, and a link can be opened by anyone who has it.
  if (c.characterId === 'ar' && !(await pictureIsFine(await readFile(path.join(dir(c.id), 'result.jpg'))))) throw new InputError('This photo can’t be shared from the booth.');
  if (!state.items.has(c.id)) return; // Deleted in the meantime.
  c.share = randomUUID();
  await save(c);
  return c.share;
}

export async function shared(token: string) {
  await ready();
  const c = [...state.items.values()].find((x) => x.share === token);
  return c && { c, data: await readFile(path.join(dir(c.id), 'result.jpg')) };
}
