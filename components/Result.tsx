'use client';
import { Columns2, Download, RefreshCw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { findCharacter } from '@/lib/characters';
import type { Creation } from '@/lib/types';
import Mask from './Mask';

const src = (c: Creation, file: 'photo' | 'result') => `/api/creations/${c.id}/${file}`;

function progress(c: Creation) {
  if (c.status === 'queued') return c.ahead ? `Waiting for ${c.ahead} ${c.ahead === 1 ? 'picture' : 'pictures'} ahead of you` : 'Getting ready';
  if (!c.step) return 'Studying your face';
  if (c.step >= c.steps) return 'Adding the finishing touches';
  const lines = findCharacter(c.characterId)?.busy ?? ['Working on it'];
  return lines[Math.floor((Date.now() - (c.startedAt ?? 0)) / 4000) % lines.length];
}

export default function Result({ c, onAgain, onDelete }: { c: Creation; onAgain: () => void; onDelete: () => void }) {
  const [compare, setCompare] = useState(false);
  const [split, setSplit] = useState(50);
  const character = findCharacter(c.characterId);
  const as = character?.as ?? 'a character';
  const working = c.status === 'queued' || c.status === 'running';

  return (
    <section className="turn">
      <div className="ask">
        <p>Turn me into {as}</p>
        <img src={src(c, 'photo')} alt="Your photo" />
      </div>
      <div className="answer">
        <Mask busy={working} />
        <div className="answer-body">
          {working && (
            <>
              <p className="working" role="status">{progress(c)}…</p>
              <div className="picture skeleton" style={{ aspectRatio: `${c.width} / ${c.height}` }}>
                <img src={src(c, 'photo')} alt="" />
                <div className="bar" role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={c.steps} aria-valuenow={c.step}>
                  <i style={{ width: `${Math.max(4, (c.step / c.steps) * 100)}%` }} />
                </div>
              </div>
              <div className="actions"><button className="pill small" onClick={onDelete}>Cancel</button></div>
            </>
          )}
          {c.status === 'error' && (
            <>
              <p role="alert">This picture didn’t work. {c.error}</p>
              <div className="actions">
                <button className="pill small" onClick={onAgain}><RefreshCw />Try again</button>
                <button className="pill small" onClick={onDelete}><Trash2 />Remove</button>
              </div>
            </>
          )}
          {c.status === 'done' && (
            <>
              <p>Here you are as {as}.</p>
              <div className="picture done" style={{ aspectRatio: `${c.width} / ${c.height}` }}>
                <img src={src(c, 'result')} alt={`You as ${as}`} />
                {compare && (
                  <>
                    <img className="before" src={src(c, 'photo')} alt="Your original photo" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }} />
                    <span className="split" style={{ left: `${split}%` }} />
                    <input type="range" min={0} max={100} value={split} onChange={(e) => setSplit(+e.target.value)} aria-label="Slide between your photo and the new picture" />
                  </>
                )}
              </div>
              <div className="actions">
                <a className="pill small" href={`${src(c, 'result')}?download=1`}><Download />Download</a>
                <button className="pill small" aria-pressed={compare} onClick={() => setCompare(!compare)}><Columns2 />Compare</button>
                <button className="pill small" onClick={onAgain}><RefreshCw />Try again</button>
                <button className="icon" onClick={onDelete} aria-label="Delete this picture" title="Delete this picture"><Trash2 /></button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
