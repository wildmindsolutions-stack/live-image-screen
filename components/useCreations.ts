'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Creation } from '@/lib/types';

/** A picture that is not on the AI computer yet, with everything needed to send it again. */
export type Outgoing = { c: Creation; photo: Blob | { sourceId: string }; retrying?: boolean; failed?: string };
export const active = (c: Creation) => c.status === 'queued' || c.status === 'running';

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Photos from phones are large, and the AI uses 2048 pixels at most, so they are made smaller before sending. */
async function shrink(blob: Blob) {
  if (blob.size < 1_200_000) return blob;
  try {
    const bmp = await createImageBitmap(blob);
    const k = Math.min(1, 2048 / Math.max(bmp.width, bmp.height));
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const small = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.92));
    return small && small.size < blob.size ? small : blob;
  } catch {
    return blob;
  }
}

/**
 * Sends one picture and returns what the AI computer stored. Weak connections are tried again. That is safe, because
 * the picture already has its id: if it did arrive the first time, the AI computer answers with the same picture.
 */
async function post(c: Creation, photo: Outgoing['photo'], onRetry?: () => void): Promise<Creation> {
  const form = new FormData();
  if (photo instanceof Blob) form.set('photo', await shrink(photo), 'photo.jpg');
  else form.set('sourceId', photo.sourceId);
  form.set('id', c.id);
  form.set('session', c.session);
  form.set('characterId', c.characterId);
  form.set('mode', c.mode);
  if (c.idea) form.set('idea', c.idea);
  if (c.body) form.set('body', c.body);
  let problem = '';
  for (let i = 0; i < 3; i++) {
    if (i) { onRetry?.(); await pause(i * 1500); }
    const res = await fetch('/api/creations', { method: 'POST', body: form, signal: AbortSignal.timeout(60_000) }).catch(() => null);
    const body = await res?.json().catch(() => null);
    if (res?.ok && body?.id) return body;
    problem = !res ? 'The connection is too weak. Check your internet and try again.' : body?.error ?? (res.status === 413 ? 'That photo is too large. Try a smaller one.' : 'Something went wrong. Try again.');
    if (res && res.status < 500) break; // The answer will not change.
  }
  throw new Error(problem);
}

/** The visitor's pictures: what the AI computer has, plus what is still being sent. */
export function useCreations(cloud: boolean) {
  const [stored, setStored] = useState<Creation[]>([]);
  const [outgoing, setOutgoing] = useState<Outgoing[]>([]);
  const [loaded, setLoaded] = useState(false);
  const asked = useRef(0);
  const shown = useRef(0);
  const gone = useRef(new Set<string>());
  const now = useRef<Creation[]>([]);
  useEffect(() => { now.current = stored; }, [stored]);
  const [photos] = useState(() => new Map<string, string>()); // Photos taken on this page, so they need no download.

  /** An answer that was asked for before the latest change is old news, and must not undo that change. */
  const refresh = useCallback(async (latest = false) => {
    const n = ++asked.current;
    // While a picture is being made, only that one and newer ones are asked for, as the history can be long.
    const from = latest ? now.current.find(active)?.createdAt ?? 0 : 0;
    const res = await fetch(`/api/creations${from ? `?from=${from}` : ''}`, { signal: AbortSignal.timeout(15_000) }).catch(() => null);
    const all: Creation[] | null = res?.ok ? await res.json().catch(() => null) : null;
    if (!all || n < shown.current) return;
    shown.current = n;
    setStored((old) => [...(from ? old.filter((c) => c.createdAt < from) : []), ...all.filter((c) => !gone.current.has(c.id))]);
    setLoaded(true);
  }, []);
  const change = useCallback((to: (all: Creation[]) => Creation[]) => { shown.current = ++asked.current; setStored(to); }, []);

  // Asks again only after the last answer came, so slow answers never pile up.
  const pace = !loaded ? 3000 : stored.some(active) ? (cloud ? 1500 : 700) : 0;
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    let over = false;
    const next = async () => { await refresh(loaded); if (!over && pace) t = setTimeout(next, pace); };
    if (pace) t = setTimeout(next, loaded ? pace : 0);
    return () => { over = true; clearTimeout(t); };
  }, [pace, loaded, refresh]);
  useEffect(() => {
    const back = () => { if (!document.hidden) void refresh(); };
    document.addEventListener('visibilitychange', back);
    addEventListener('online', back);
    return () => { document.removeEventListener('visibilitychange', back); removeEventListener('online', back); };
  }, [refresh]);

  const deliver = useCallback(async (o: Outgoing) => {
    const { c } = o;
    const mark = (to: Partial<Outgoing>) => setOutgoing((all) => all.map((x) => (x.c.id === c.id ? { ...x, ...to } : x)));
    try {
      const made = await post(c, o.photo, () => mark({ retrying: true }));
      if (gone.current.has(c.id)) return void fetch(`/api/creations/${c.id}`, { method: 'DELETE' }).catch(() => {}); // Cancelled while it was being sent.
      change((all) => [...all.filter((x) => x.id !== made.id), made]);
      setOutgoing((all) => all.filter((x) => x.c.id !== c.id));
    } catch (e) {
      mark({ failed: (e as Error).message, retrying: false });
      void refresh(); // It can have arrived even when every answer got lost.
    }
  }, [change, refresh]);

  /** Shows the picture at once, then sends it. */
  const send = useCallback((wanted: Pick<Creation, 'session' | 'characterId' | 'idea' | 'body' | 'mode'>, photo: Outgoing['photo']) => {
    const c: Creation = { ...wanted, id: crypto.randomUUID(), status: 'queued', createdAt: Date.now(), step: 0, steps: 1, width: 2, height: 3 };
    const url = photo instanceof Blob ? URL.createObjectURL(photo) : photos.get(photo.sourceId);
    if (url) photos.set(c.id, url);
    const o = { c, photo };
    setOutgoing((all) => [...all, o]);
    void deliver(o);
  }, [deliver, photos]);

  const again = useCallback((o: Outgoing) => {
    const fresh = { ...o, failed: undefined, retrying: false };
    setOutgoing((all) => all.map((x) => (x.c.id === o.c.id ? fresh : x)));
    void deliver(fresh);
  }, [deliver]);

  /** For pictures that are already finished (AR): waits until the picture is stored. */
  const keep = useCallback(async (c: Creation, photo: Blob) => {
    const made = await post(c, photo);
    change((all) => [...all.filter((x) => x.id !== made.id), made]);
  }, [change]);

  const remove = useCallback(async (ids: string[]) => {
    ids.forEach((id) => gone.current.add(id));
    setOutgoing((all) => all.filter((o) => !ids.includes(o.c.id)));
    change((all) => all.filter((c) => !ids.includes(c.id)));
    await Promise.all(ids.map(async (id) => {
      const res = await fetch(`/api/creations/${id}`, { method: 'DELETE' }).catch(() => null);
      if (!res?.ok) gone.current.delete(id); // Still there, so show it again.
    }));
    void refresh();
  }, [change, refresh]);

  const items = useMemo(() => {
    const ids = new Set(stored.map((c) => c.id));
    return [...stored, ...outgoing.filter((o) => !ids.has(o.c.id)).map((o) => o.c)];
  }, [stored, outgoing]);
  const photoOf = useCallback((c: Creation) => photos.get(c.id) ?? `/api/creations/${c.id}/photo?small=1`, [photos]);

  return { items, outgoing, loaded, send, again, keep, remove, photoOf };
}
