'use client';
import { ArrowUp, Camera, Check, ChevronDown, CircleAlert, Menu, Moon, Plus, Shuffle, Sparkles, Sun, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { type Character, characters, findCharacter, findIdeas } from '@/lib/characters';
import type { Creation } from '@/lib/types';
import type { Mode } from '@/lib/workflow';
import ArDialog from './ArDialog';
import Mask from './Mask';
import PhotoDialog from './PhotoDialog';
import Result from './Result';
import { useCreations } from './useCreations';

const MODES: { id: Mode; name: string; note: string }[] = [
  { id: 'fast', name: 'Fast', note: 'About 25 seconds' },
  { id: 'detailed', name: 'Detailed', note: 'About 40 seconds, finer details' },
];
/** What to become: a ready character, or the guest's own words. */
type Wish = Character | { idea: string };

/** `cloud` is true on the public website, where the pictures are made by a PC somewhere else. */
export default function Studio({ cloud }: { cloud: boolean }) {
  const { items, outgoing, loaded, send, again, keep, remove, photoOf } = useCreations(cloud);
  const [session, setSession] = useState<string | null>(null);
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [picked, setPicked] = useState<Character | null>(null);
  const [text, setText] = useState('');
  const [ar, setAr] = useState(false);
  const [mode, setMode] = useState<Mode>('fast');
  const [dialog, setDialog] = useState<{ file?: File } | null>(null);
  const [engine, setEngine] = useState<boolean | null>(null);
  const [rail, setRail] = useState(true);
  const [dropping, setDropping] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let misses = 0;
    let t: ReturnType<typeof setTimeout>;
    // One missed answer can be a weak connection, so the engine counts as off only after two.
    const check = async () => {
      clearTimeout(t);
      if (document.hidden) return;
      const on = await fetch('/api/status', { signal: AbortSignal.timeout(12_000) }).then((r) => r.json()).then((s) => s.ready === true, () => false);
      misses = on ? 0 : misses + 1;
      if (on) setEngine(true);
      else if (misses > 1) setEngine(false);
      clearTimeout(t);
      t = setTimeout(check, on ? (cloud ? 30_000 : 10_000) : 4000);
    };
    void check();
    document.addEventListener('visibilitychange', check);
    if (matchMedia('(max-width: 860px)').matches) setRail(false);
    return () => { clearTimeout(t); document.removeEventListener('visibilitychange', check); };
  }, [cloud]);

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
  const photoUrl = inThread ? photoOf(thread[0]) : photo?.url;

  // Keep the newest picture in view when it is added and when it finishes.
  const lastKey = last && `${last.id}${last.status === 'done'}`;
  useEffect(() => { if (lastKey) end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [lastKey]);

  const closeRailOnPhone = () => { if (matchMedia('(max-width: 860px)').matches) setRail(false); };
  const startNew = () => { setSession(null); setPhoto(null); clear(); closeRailOnPhone(); };

  /** The photo may still be on its way to the AI computer, and then it is sent again with the new wish. */
  const photoFrom = (c: Creation) => outgoing.find((o) => o.c.id === c.id)?.photo ?? { sourceId: c.id };
  const make = (wanted: Wish, from: Blob | { sourceId: string }, quality = mode, id: string = crypto.randomUUID()) => {
    send({ session: id, mode: quality, ...('idea' in wanted ? { characterId: 'custom', idea: wanted.idea } : { characterId: wanted.id }) }, from);
    setSession(id);
    setPhoto(null);
    clear();
  };

  const go = () => {
    if (!wish) return;
    if (inThread) make(wish, photoFrom(thread[0]), mode, thread[0].session);
    else if (photo) make(wish, photo.blob);
    else setDialog({});
  };
  const pick = (c: Character) => {
    setPicked(c);
    setText(c.as);
    if (!inThread && !photo) setDialog({});
  };
  const surprise = () => pick(characters.filter((c) => c !== picked)[Math.floor(Math.random() * (characters.length - 1))]);

  const usePhoto = (blob: Blob) => {
    setDialog(null);
    if (wish) make(wish, blob); // A new photo starts a new set.
    else {
      setSession(null);
      setPhoto({ blob, url: URL.createObjectURL(blob) });
    }
  };

  /** AR photos are already finished, so they only need to be stored for sending and printing. */
  const keepArPhoto = async (blob: Blob, scene: string) => {
    const id = crypto.randomUUID();
    try {
      await keep({ id: crypto.randomUUID(), session: id, characterId: 'ar', idea: scene, mode: 'fast', status: 'done', createdAt: Date.now(), step: 0, steps: 1, width: 3, height: 4 }, blob);
    } catch (e) {
      return (e as Error).message;
    }
    setSession(id);
    setPhoto(null);
    clear();
    setAr(false);
  };

  const removeSession = (id: string) => {
    if (id === session) startNew();
    void remove(items.filter((c) => c.session === id).map((c) => c.id));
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
          {(sessions.length > 0 || !loaded) && <h2>{loaded ? 'Recent' : 'Loading your pictures…'}</h2>}
          {sessions.map((s) => (
            <RecentRow key={s[0].session} items={s} photoOf={photoOf} current={s[0].session === session}
              onOpen={() => { setSession(s[0].session); setPhoto(null); clear(); closeRailOnPhone(); }}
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
            {thread.map((c) => {
              const out = outgoing.find((o) => o.c === c); // Only while the AI computer does not have it.
              const same = c.idea ? { idea: c.idea } : findCharacter(c.characterId);
              return <Result key={c.id} c={c} out={out} photo={photoOf(c)} cloud={cloud} onDelete={() => void remove([c.id])}
                onAgain={() => { if (out) again(out); else if (same) make(same, { sourceId: c.id }, c.mode, c.session); }} />;
            })}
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
          {engine === false && <p className="notice" role="status"><CircleAlert />{cloud ? 'The AI computer is offline right now. Try again later.' : 'The AI engine is off, so pictures can’t be made. Close the app and open Start.bat again.'}</p>}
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
            <form className="wish" onSubmit={(e) => { e.preventDefault(); go(); }}>
              <input value={text} onChange={(e) => { setText(e.target.value); setPicked(null); }} maxLength={140} enterKeyHint="go" autoComplete="off"
                aria-label="Who do you want to be?" placeholder={inThread ? 'Type another idea' : photo ? 'Now type who you want to be' : 'Type who you want to be'} />
              {text && <button type="button" className="icon" onClick={clear} aria-label="Clear"><X /></button>}
            </form>
            <button className="icon" onClick={surprise} aria-label="Surprise me" title="Surprise me"><Shuffle /></button>
            <ModeMenu mode={mode} onChange={setMode} />
            <button className="send" disabled={!wish} onClick={() => go()} aria-label="Make my picture" title="Make my picture"><ArrowUp /></button>
          </div>
          <p className="small-print">{cloud ? 'Photos are sent to our AI computer' : 'Photos are stored on this PC'} and kept until you delete them. Faces may not match exactly.</p>
        </div>
      </main>

      {dropping && <div className="drop">Drop your photo here</div>}
      {dialog && <PhotoDialog file={dialog.file} action={wish ? 'Make my picture' : 'Use this photo'} onUse={usePhoto} onClose={() => setDialog(null)} />}
      {ar && <ArDialog onUse={keepArPhoto} onClose={() => setAr(false)} />}
    </div>
  );
}

function RecentRow({ items, photoOf, current, onOpen, onDelete }: { items: Creation[]; photoOf: (c: Creation) => string; current: boolean; onOpen: () => void; onDelete: () => void }) {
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
        <img src={done ? `/api/creations/${done.id}/result?small=1` : photoOf(items[0])} alt="" loading="lazy" /><span>{names}</span>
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
