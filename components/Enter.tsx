'use client';
import { useState } from 'react';
import Mask from './Mask';

/** Asks for the access code on the public website. */
export default function Enter() {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setProblem('');
    const res = await fetch('/api/enter', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) }).catch(() => null);
    if (res?.ok) return location.reload();
    setProblem(res?.status === 401 ? 'That code is not right. Try again.' : 'Could not check the code. Check your internet and try again.');
    setBusy(false);
  };
  return (
    <form className="enter" onSubmit={submit}>
      <Mask size={44} />
      <h1>Welcome to Kirdar</h1>
      <label htmlFor="code">Access code</label>
      <input id="code" value={code} onChange={(e) => setCode(e.target.value)} autoFocus autoComplete="off" autoCapitalize="none" spellCheck={false} aria-describedby="code-problem" />
      <p id="code-problem" role="alert">{problem}</p>
      <button className="pill primary" disabled={busy || !code.trim()}>{busy ? 'Checking…' : 'Continue'}</button>
    </form>
  );
}
