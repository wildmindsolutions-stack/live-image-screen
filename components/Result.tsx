'use client';
import { Check, Columns2, Download, Mail, MessageCircle, Printer, QrCode, RefreshCw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { findCharacter } from '@/lib/characters';
import type { Creation } from '@/lib/types';
import Mask from './Mask';
import { printPicture } from './print';
import Send, { type Way } from './Send';
import type { Outgoing } from './useCreations';

const src = (c: Creation, file: 'photo' | 'result') => `/api/creations/${c.id}/${file}`;

function progress(c: Creation, out?: Outgoing) {
  if (out) return out.retrying ? 'The connection is weak. Sending your photo again' : 'Sending your photo';
  if (c.status === 'queued') return c.ahead ? `Waiting for ${c.ahead} ${c.ahead === 1 ? 'picture' : 'pictures'} ahead of you` : 'Getting ready';
  if ((c.tries ?? 0) > 1 && !c.step) return 'That one didn’t work, so I’m trying again';
  if (!c.step) return 'Studying your face';
  if (c.step >= c.steps) return 'Adding the finishing touches';
  const lines = findCharacter(c.characterId)?.busy ?? ['Working on it'];
  return lines[Math.floor((Date.now() - (c.startedAt ?? 0)) / 4000) % lines.length];
}

/** The ring and the three stages shown over the blurred photo. */
function Ring({ c }: { c: Creation }) {
  const part = c.status === 'queued' ? 0 : c.step / c.steps;
  const percent = Math.round(c.status === 'queued' ? 0 : 6 + part * 90);
  const stages: [string, boolean][] = [['Studying the face', part > 0], ['Costume and scene', part >= 0.7], ['Finishing the details', part >= 1]];
  const now = stages.findIndex(([, done]) => !done);
  return (
    <div className="making">
      <div className="ring" role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
        <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" /><circle cx="50" cy="50" r="44" pathLength={100} strokeDasharray={`${percent} 100`} /></svg>
        <b>{percent}%</b>
      </div>
      <ul>{stages.map(([name, done], i) => <li key={name} data-state={done ? 'done' : i === now && c.status === 'running' ? 'now' : 'next'}><i>{done && <Check />}</i>{name}</li>)}</ul>
    </div>
  );
}

export default function Result({ c, out, photo, cloud, onAgain, onDelete }: { c: Creation; out?: Outgoing; photo: string; cloud: boolean; onAgain: () => void; onDelete: () => void }) {
  const [compare, setCompare] = useState(false);
  const [split, setSplit] = useState(50);
  const character = findCharacter(c.characterId);
  const ar = c.characterId === 'ar';
  const as = c.idea ?? character?.as ?? 'a character';
  const [way, setWay] = useState<Way | null>(null);
  const problem = out?.failed ?? (c.status === 'error' ? c.error : undefined);
  const working = !problem && (c.status === 'queued' || c.status === 'running');

  return (
    <section className="turn">
      <div className="ask">
        <p>{ar ? `Live AR: ${as}` : c.idea ? `“${as}”` : `Turn me into ${as}`}</p>
        <img src={photo} alt="Your photo" />
      </div>
      <div className="answer">
        <Mask busy={working} />
        <div className="answer-body">
          {working && (
            <>
              <p className="working" role="status">{progress(c, out)}…</p>
              <div className="picture skeleton" style={{ aspectRatio: `${c.width} / ${c.height}` }}>
                <img src={photo} alt="" />
                <Ring c={c} />
              </div>
              <div className="actions"><button className="pill small" onClick={onDelete}>Cancel</button></div>
            </>
          )}
          {(problem !== undefined || c.status === 'error') && (
            <>
              <p role="alert">{out ? 'Your photo was not sent.' : 'This picture didn’t work.'} {problem}</p>
              <div className="actions">
                <button className="pill small" onClick={onAgain}><RefreshCw />Try again</button>
                <button className="pill small" onClick={onDelete}><Trash2 />Remove</button>
              </div>
            </>
          )}
          {c.status === 'done' && (
            <>
              <p>{ar ? 'Here is your photo.' : c.idea ? 'Here is your picture.' : `Here you are as ${as}.`}</p>
              <div className="picture done" style={{ aspectRatio: `${c.width} / ${c.height}`, backgroundImage: `url(${src(c, 'result')}?small=1)` }}>
                <img src={src(c, 'result')} alt={ar ? `Your photo with ${as}` : `You as ${as}`} />
                {compare && (
                  <>
                    <img className="before" src={src(c, 'photo')} alt="Your original photo" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }} />
                    <span className="split" style={{ left: `${split}%` }} />
                    <input type="range" min={0} max={100} value={split} onChange={(e) => setSplit(+e.target.value)} aria-label="Slide between your photo and the new picture" />
                  </>
                )}
              </div>
              <div className="actions">
                <button className="pill small" onClick={() => setWay('whatsapp')}><MessageCircle />WhatsApp</button>
                <button className="pill small" onClick={() => setWay('email')}><Mail />Email</button>
                <button className="pill small" onClick={() => printPicture(src(c, 'result'), as)}><Printer />Print</button>
                <button className="pill small" onClick={() => setWay('phone')}><QrCode />QR code</button>
                <a className="pill small" href={`${src(c, 'result')}?download=1`}><Download />Download</a>
                {!ar && <button className="pill small" aria-pressed={compare} onClick={() => setCompare(!compare)}><Columns2 />Compare</button>}
                {!ar && <button className="pill small" onClick={onAgain}><RefreshCw />Try again</button>}
                <button className="icon" onClick={onDelete} aria-label="Delete this picture" title="Delete this picture"><Trash2 /></button>
              </div>
              {way && <Send c={c} way={way} cloud={cloud} onClose={() => setWay(null)} />}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
