'use client';
import { ArrowUp, Camera, Check, ChevronDown, CircleAlert, Menu, Moon, Plus, Shuffle, Sparkles, Sun, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type Character, characters, findCharacter, findIdeas } from '@/lib/characters';
import type { Creation } from '@/lib/types';
import type { Mode } from '@/lib/workflow';
import ArDialog from './ArDialog';
import Mask from './Mask';
import PhotoDialog from './PhotoDialog';
import Result from './Result';

const MODES: { id: Mode; name: string; note: string }[] = [
  { id: 'fast', name: 'Fast', note: 'About 25 seconds' },
  { id: 'detailed', name: 'Detailed', note: 'About 40 seconds, finer details' },
];
/** What to become: a ready character, or the guest's own words. */
type Wish = Character | { idea: string };
const active = (c: Creation) => c.status === 'queued' || c.status === 'running';

/** Vercel accepts uploads up to 4.5 MB, and the AI uses 1600 pixels at most, so large photos are made smaller first. */
async function shrink(blob: Blob) {
  if (blob.size < 3_000_000) return blob;
  try {
    const bmp = await createImageBitmap(blob);
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    return await new Promise<Blob>((ok) => canvas.toBlob((b) => ok(b ?? blob), 'image/jpeg', 0.94));
  } catch {
    return blob;
  }
}

/** `cloud` is true on the public website, where the pictures are made by a PC somewhere else. */
export default function Studio({ cloud }: { cloud: boolean }) {
  const [items, setItems] = useState<Creation[]>([]);
  const [session, setSession] = useState<string | null>(null);
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [picked, setPicked] = useState<Character | null>(null);
  const [text, setText] = useState('');
  const [ar, setAr] = useState(false);
  const [mode, setMode] = useState<Mode>('fast');
  const [dialog, setDialog] = useState<{ file?: File } | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [engine, setEngine] = useState<boolean | null>(null);
  const [rail, setRail] = useState(true);
  const [dropping, setDropping] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    const res = await fetch('/api/creations').catch(() => null);
    if (res?.ok) setItems(await res.json());
  }, []);

  useEffect(() => {
    void refresh();
    const check = () => { if (!document.hidden) void fetch('/api/status').then((r) => r.json()).then((s) => setEngine(s.ready === true)).catch(() => setEngine(false)); };
    check();
    const t = setInterval(check, cloud ? 30_000 : 10_000);
    document.addEventListener('visibilitychange', check);
    if (matchMedia('(max-width: 860px)').matches) setRail(false);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', check); };
  }, [refresh, cloud]);

  const busy = items.some(active);
  useEffect(() => {
    if (!busy) return;
    const t = setInterval(refresh, cloud ? 1500 : 700);
    return () => clearInterval(t);
  }, [busy, refresh, cloud]);

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

  const sessions = useMemo(() => {
    const map = new Map<string, Creation[]>();
    for (const c of items) map.set(c.session, [...(map.get(c.session) ?? []), c]);
    return [...map.values()].reverse();
  }, [items]);
  const thread = session ? items.filter((c) => c.session === session) : [];
  const inThread = thread.length > 0;
  const wish: Wish | null = picked ?? (text.trim().length >= 3 ? { idea: text.trim() } : null);
  const searching = !picked && text.trim().length > 1;
  const found = useMemo(() => (searching ? findIdeas(text) : []), [searching, text]);
  const ideas = found.length ? found : characters;
  const clear = () => { setPicked(null); setText(''); };
  const last = thread.at(-1);
  const photoUrl = inThread ? `/api/creations/${thread[0].id}/photo` : photo?.url;

  // Keep the newest picture in view when it is added and when it finishes.
  const lastKey = last && `${last.id}${last.status === 'done'}`;
  useEffect(() => { if (lastKey) end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [lastKey]);

  const closeRailOnPhone = () => { if (matchMedia('(max-width: 860px)').matches) setRail(false); };
  const startNew = () => { setSession(null); setPhoto(null); clear(); setError(''); closeRailOnPhone(); };

  const send = async (wanted: Wish, from: { blob: Blob } | { sourceId: string }, quality = mode) => {
    if (sending) return;
    setSending(true);
    setError('');
    const id = 'sourceId' in from && session ? session : crypto.randomUUID();
    const form = new FormData();
    if ('blob' in from) form.set('photo', await shrink(from.blob), 'photo.jpg');
    else form.set('sourceId', from.sourceId);
    form.set('session', id);
    if ('idea' in wanted) form.set('idea', wanted.idea);
    form.set('characterId', 'idea' in wanted ? 'custom' : wanted.id);
    form.set('mode', quality);
    try {
      const res = await fetch('/api/creations', { method: 'POST', body: form });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body) throw new Error(body?.error ?? (res.status === 413 ? 'That photo is too large. Try a smaller one.' : 'Something went wrong. Try again.'));
      setItems((all) => [...all, body]);
      setSession(id);
      setPhoto(null);
      clear();
    } catch (e) {
      setError(e instanceof TypeError ? cloud ? 'You seem to be offline. Check your internet and try again.' : 'The app is not answering. Open Start.bat again.' : (e as Error).message);
      if ('blob' in from) setPhoto((p) => p ?? { blob: from.blob, url: URL.createObjectURL(from.blob) });
    } finally {
      setSending(false);
    }
  };

  const go = () => {
    if (!wish) return;
    if (inThread) void send(wish, { sourceId: thread[0].id });
    else if (photo) void send(wish, photo);
    else setDialog({});
  };
  const pick = (c: Character) => {
    setPicked(c);
    setText(c.as);
    setError('');
    if (!inThread && !photo) setDialog({});
  };
  const surprise = () => pick(characters.filter((c) => c !== picked)[Math.floor(Math.random() * (characters.length - 1))]);

  const usePhoto = (blob: Blob) => {
    setDialog(null);
    if (inThread) setSession(null); // A new photo starts a new set.
    if (wish) void send(wish, { blob });
    else setPhoto({ blob, url: URL.createObjectURL(blob) });
  };

  /** AR photos are already finished, so they only need to be stored for sending and printing. */
  const keepArPhoto = async (blob: Blob, scene: string) => {
    const id = crypto.randomUUID();
    const form = new FormData();
    form.set('photo', await shrink(blob), 'photo.jpg');
    form.set('session', id);
    form.set('characterId', 'ar');
    form.set('idea', scene);
    const res = await fetch('/api/creations', { method: 'POST', body: form }).catch(() => null);
    const body = await res?.json().catch(() => null);
    if (!res?.ok || !body) return (body?.error as string) ?? 'The photo could not be saved. Try again.';
    setItems((all) => [...all, body]);
    setSession(id);
    setPhoto(null);
    clear();
    setAr(false);
  };

  const removeOne = async (c: Creation) => {
    setItems((all) => all.filter((x) => x.id !== c.id));
    await fetch(`/api/creations/${c.id}`, { method: 'DELETE' });
    void refresh();
  };
  const removeSession = async (id: string) => {
    setItems((all) => all.filter((x) => x.session !== id));
    if (id === session) startNew();
    await fetch(`/api/creations?session=${id}`, { method: 'DELETE' });
    void refresh();
  };

  return (
    <div
      className="app" data-rail={rail}
      onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDropping(true); } }}
      onDragLeave={(e) => { if (!e.relatedTarget) setDropping(false); }}
      onDrop={(e) => { e.preventDefault(); setDropping(false); const file = e.dataTransfer.files[0]; if (file && !dialog) setDialog({ file }); }}
    >
      <aside className="rail" aria-label="Your pictures">
        <button className="icon" onClick={() => setRail(!rail)} aria-label={rail ? 'Close menu' : 'Open menu'} aria-expanded={rail}><Menu /></button>
        <button className="new" onClick={startNew} disabled={!inThread && !photo && !picked} aria-label="New photo"><Plus /><span>New photo</span></button>
        <div className="recent">
          {sessions.length > 0 && <h2>Recent</h2>}
          {sessions.map((s) => (
            <RecentRow key={s[0].session} items={s} current={s[0].session === session}
              onOpen={() => { setSession(s[0].session); setPhoto(null); clear(); setError(''); closeRailOnPhone(); }}
              onDelete={() => removeSession(s[0].session)} />
          ))}
        </div>
        <div className="rail-foot">
          <ThemeButton />
          <p className="engine" data-on={engine ?? 'wait'}><i /><span>{engine === null ? 'Checking the AI engine' : engine ? 'AI engine is on' : 'AI engine is off'}</span></p>
        </div>
      </aside>
      <button className="scrim" aria-label="Close menu" tabIndex={-1} onClick={() => setRail(false)} />

      <main>
        <div className="top">
          <button className="icon phone-only" onClick={() => setRail(true)} aria-label="Open menu"><Menu /></button>
          <Mask size={26} /><span className="brand">Kirdar</span>
          <button className="pill small ar-open" onClick={() => setAr(true)}><Sparkles />Live AR</button>
        </div>

        {inThread ? (
          <div className="thread">
            {thread.map((c) => <Result key={c.id} c={c} cloud={cloud} onDelete={() => removeOne(c)} onAgain={() => { const again = c.idea ? { idea: c.idea } : findCharacter(c.characterId); if (again) void send(again, { sourceId: c.id }, c.mode); }} />)}
            <div ref={end} className="thread-end" />
          </div>
        ) : (
          <div className="home">
            <h1><span>Hello there</span>Who do you want to be today?</h1>
            {searching && <p className="ideas" role="status">{found.length ? <>Ideas for “{text.trim()}”. Pick one, or make your own.</> : <>“{text.trim()}” is all yours. Press the arrow to make it.</>}</p>}
            <div className="grid">
              {ideas.map((c) => (
                <button key={c.id} className="card" aria-pressed={picked?.id === c.id} onClick={() => pick(c)}>
                  <img src={`/characters/${c.id}.webp`} alt="" />
                  <span className="card-text"><b>{c.name}</b><small>{c.tagline}</small></span>
                  {picked?.id === c.id && <span className="tick"><Check /></span>}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="dock">
          {error && <p className="notice" role="alert"><CircleAlert />{error}<button className="icon" onClick={() => setError('')} aria-label="Dismiss"><X /></button></p>}
          {engine === false && !error && <p className="notice" role="status"><CircleAlert />{cloud ? 'The AI computer is offline right now. Try again later.' : 'The AI engine is off, so pictures can’t be made. Close the app and open Start.bat again.'}</p>}
          {inThread && (
            <div className="strip" role="group" aria-label="Choose another character">
              {ideas.map((c) => (
                <button key={c.id} aria-pressed={picked?.id === c.id} onClick={() => pick(c)}><img src={`/characters/${c.id}.webp`} alt="" />{c.name}</button>
              ))}
            </div>
          )}
          <div className="composer">
            <button className="photo-slot" onClick={() => setDialog({})} aria-label={photoUrl ? 'Change photo' : 'Add your photo'} title={photoUrl ? 'Change photo' : 'Add your photo'}>
              {photoUrl ? <img src={photoUrl} alt="Your photo" /> : <Camera />}
            </button>
            <form className="wish" onSubmit={(e) => { e.preventDefault(); if (!sending && engine !== false) go(); }}>
              <input value={text} onChange={(e) => { setText(e.target.value); setPicked(null); setError(''); }} maxLength={140} enterKeyHint="go" autoComplete="off"
                aria-label="Who do you want to be?" placeholder={inThread ? 'Type another idea' : photo ? 'Now type who you want to be' : 'Type who you want to be'} />
              {text && <button type="button" className="icon" onClick={clear} aria-label="Clear"><X /></button>}
            </form>
            <button className="icon" onClick={surprise} aria-label="Surprise me" title="Surprise me"><Shuffle /></button>
            <ModeMenu mode={mode} onChange={setMode} />
            <button className="send" disabled={!wish || sending || engine === false} onClick={() => go()} aria-label="Make my picture" title="Make my picture"><ArrowUp /></button>
          </div>
          <p className="small-print">{cloud ? 'Photos are sent to our AI computer' : 'Made by AI on this PC'} and deleted after 24 hours. Faces may not match exactly.</p>
        </div>
      </main>

      {dropping && <div className="drop">Drop your photo here</div>}
      {dialog && <PhotoDialog file={dialog.file} action={wish ? 'Make my picture' : 'Use this photo'} onUse={usePhoto} onClose={() => setDialog(null)} />}
      {ar && <ArDialog onUse={keepArPhoto} onClose={() => setAr(false)} />}
    </div>
  );
}

function RecentRow({ items, current, onOpen, onDelete }: { items: Creation[]; current: boolean; onOpen: () => void; onDelete: () => void }) {
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const t = setTimeout(() => setSure(false), 4000);
    return () => clearTimeout(t);
  }, [sure]);
  const names = [...new Set(items.map((c) => c.idea ?? findCharacter(c.characterId)?.name ?? 'Picture'))].join(', ');
  const done = items.findLast((c) => c.status === 'done');
  return (
    <div className="recent-row" data-current={current}>
      <button className="recent-open" onClick={onOpen} aria-current={current || undefined} title={names}>
        <img src={`/api/creations/${(done ?? items[0]).id}/${done ? 'result' : 'photo'}`} alt="" /><span>{names}</span>
      </button>
      {sure
        ? <button className="sure" onClick={onDelete} autoFocus>Delete</button>
        : <button className="icon" onClick={() => setSure(true)} aria-label={`Delete ${names}`}><Trash2 /></button>}
    </div>
  );
}

function ThemeButton() {
  const flip = () => {
    const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    localStorage.theme = next;
  };
  return <button className="theme" onClick={flip} aria-label="Switch between light and dark"><Sun className="sun" /><Moon className="moon" /><span>Light or dark</span></button>;
}

function ModeMenu({ mode, onChange }: { mode: Mode; onChange: (m: Mode) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div className="mode" ref={box}>
      <button className="mode-button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`Quality: ${MODES.find((m) => m.id === mode)?.name}`}>{MODES.find((m) => m.id === mode)?.name}<ChevronDown /></button>
      {open && (
        <div className="menu" role="group" aria-label="Quality">
          {MODES.map((m) => (
            <button key={m.id} aria-pressed={m.id === mode} onClick={() => { onChange(m.id); setOpen(false); }}>
              <span><b>{m.name}</b><small>{m.note}</small></span>{m.id === mode && <Check />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
