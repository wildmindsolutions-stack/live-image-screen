import { rm } from 'node:fs/promises';
import path from 'node:path';

const URL_BASE = process.env.COMFY_URL ?? 'http://127.0.0.1:8188';
const COMFY_DIR = process.env.COMFY_DIR ?? 'D:\\ComfyUI\\ComfyUI_windows_portable\\ComfyUI';

export class EngineError extends Error {}

async function call(route: string, init?: RequestInit) {
  let res: Response;
  try {
    res = await fetch(`${URL_BASE}/api${route}`, { ...init, cache: 'no-store', signal: init?.signal ?? AbortSignal.timeout(30_000) });
  } catch {
    throw new EngineError('The AI engine is not running.');
  }
  if (!res.ok) throw new EngineError(`The AI engine refused the job (${res.status}): ${(await res.text()).slice(0, 400)}`);
  return res;
}

export async function engineReady() {
  try {
    await call('/system_stats', { signal: AbortSignal.timeout(2500) });
    return true;
  } catch {
    return false;
  }
}

/** ComfyUI can still be reading the file, which locks it on Windows, so keep trying for a while. */
async function removeTemp(name: string) {
  for (let i = 0; i < 60; i++) {
    try {
      return await rm(path.join(COMFY_DIR, 'temp', path.basename(name)), { force: true });
    } catch {
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  console.error('Could not delete a temporary picture:', name);
}

export const interrupt = (promptId: string) =>
  call('/interrupt', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt_id: promptId }) }).catch(() => {});

type Outputs = Record<string, { images?: { filename: string; subfolder: string; type: string }[]; text?: string[] }>;
type History = Record<string, { status: { status_str: string; completed?: boolean; messages?: [string, Record<string, unknown>][] }; outputs: Outputs }>;

type Job = {
  photo?: Buffer;
  build: (uploadedName?: string) => object;
  onStart?: (promptId: string) => void;
  onProgress?: (step: number, steps: number) => void;
  /** Give up after this long. */
  limitMs?: number;
};

/** Makes a picture and returns it as PNG. */
export const runWorkflow = (job: Job) => run(job, async (outputs, temp) => {
  const out = outputs.save?.images?.[0];
  if (!out) return;
  temp.push(out.filename);
  return Buffer.from(await (await call(`/view?${new URLSearchParams(out)}`)).arrayBuffer());
});

/** Gets a short text answer. */
export const runQuestion = (job: Job) => run(job, async (outputs) => outputs.ask?.text?.[0]?.trim());

/** Runs one job. The copies ComfyUI makes are removed afterwards. */
async function run<T>(opts: Job, read: (outputs: Outputs, temp: string[]) => Promise<T | undefined>): Promise<T> {
  const clientId = crypto.randomUUID();
  const temp: string[] = [];
  let ws: WebSocket | undefined;
  let promptId = '';
  try {
    let image: string | undefined;
    if (opts.photo) {
      const form = new FormData();
      form.set('image', new Blob([new Uint8Array(opts.photo)]), `${clientId}.jpg`);
      form.set('type', 'temp');
      const up = (await (await call('/upload/image', { method: 'POST', body: form })).json()) as { name: string };
      temp.push(up.name);
      image = `${up.name} [temp]`;
    }

    ws = new WebSocket(`${URL_BASE.replace(/^http/, 'ws')}/ws?clientId=${clientId}`);
    ws.onmessage = (e) => {
      if (typeof e.data !== 'string') return;
      const { type, data } = JSON.parse(e.data);
      if (type === 'progress' && data.node === 'sample') opts.onProgress?.(data.value, data.max);
    };
    ws.onerror = () => {}; // Progress is a nicety; the result is read from the history below.

    const body = JSON.stringify({ prompt: opts.build(image), client_id: clientId });
    const queued = (await (await call('/prompt', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })).json()) as { prompt_id: string };
    promptId = queued.prompt_id;
    opts.onStart?.(promptId);

    const deadline = Date.now() + (opts.limitMs ?? 15 * 60_000);
    while (Date.now() < deadline) {
      const entry = ((await (await call(`/history/${promptId}`)).json()) as History)[promptId];
      if (entry) {
        const answer = entry.status.status_str === 'success' ? await read(entry.outputs, temp) : undefined;
        if (answer === undefined) {
          const err = entry.status.messages?.find(([t]) => t === 'execution_error')?.[1];
          throw new EngineError(err ? `The AI engine stopped: ${String(err.exception_message).slice(0, 300)}` : 'The picture was stopped.');
        }
        return answer;
      }
      await new Promise((r) => setTimeout(r, 400));
    }
    await interrupt(promptId);
    throw new EngineError('The picture took too long and was stopped.');
  } finally {
    ws?.close();
    for (const name of temp) void removeTemp(name);
    if (promptId) await call('/history', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ delete: [promptId] }) }).catch(() => {});
  }
}
