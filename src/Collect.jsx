import { useEffect, useState } from 'react';
import { submit } from './api.js';
import { columns, initialData, isShown, steps, today } from './questions.js';
import Header from './Header.jsx';
import LoadState from './LoadState.jsx';
import Question from './Question.jsx';
import { useAssemblies } from './useAssemblies.js';
import { go, push, useHash } from './useHash.js';

const DRAFT = 'member-draft';
const blank = (assemblyId = '') => ({ id: crypto.randomUUID(), assemblyId, data: initialData() });

function readDraft() {
  try {
    return JSON.parse(localStorage.getItem(DRAFT)) ?? blank();
  } catch {
    return blank();
  }
}

// The history holds the assembly screen, then step 1, step 2 and so on. So a screen's number is also its place there.
const screenOf = (hash) => {
  const n = Number(/^step-(\d)$/.exec(hash)?.[1] ?? 0);
  return n <= steps.length ? n : 0;
};

function goTo(screen) {
  const move = screen - screenOf(window.location.hash.slice(1));
  if (move === 1) push(`step-${screen}`);
  else if (move) go(move);
}

// Forward can't skip past a question that must be answered or put right first.
const isBlocked = (data) => (q) => {
  const v = (data[q.id] ?? '').trim();
  return isShown(q, data) && (v ? (q.type === 'email' && !v.includes('@')) || (q.past && v > today()) : q.required);
};

// Something was typed for a member who hasn't been saved yet.
const isStarted = (data) => {
  const untouched = initialData();
  return columns.some((c) => (data[c.id] ?? '') !== (untouched[c.id] ?? ''));
};

export default function Collect() {
  const state = useAssemblies();
  const [draft, setDraft] = useState(readDraft);
  const [showMore, setShowMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [discarded, setDiscarded] = useState(null);
  useEffect(() => {
    try { localStorage.setItem(DRAFT, JSON.stringify(draft)); } catch { /* storage is blocked: carry on without a draft */ }
  }, [draft]);

  const screen = screenOf(useHash());
  const firstBlocked = steps.findIndex((s) => s.questions.some(isBlocked(draft.data)));
  const step = Math.min(Math.max(screen - 1, 0), firstBlocked < 0 ? steps.length : firstBlocked);
  useEffect(() => { window.scrollTo(0, 0); }, [step]);
  // After a save, or a Forward that would skip a question, the history has to follow the step that is showing.
  useEffect(() => { if (screen > step + 1) goTo(step + 1); }, [screen, step]);

  const assembly = screen > 0 && state.list?.find((a) => String(a.id) === String(draft.assemblyId));
  const last = step === steps.length - 1;

  function chooseAssembly(id) {
    setMsg(null);
    setDiscarded(null);
    setDraft((d) => ({ ...d, assemblyId: id }));
    goTo(1);
  }

  async function next(e) {
    e.preventDefault();
    setMsg(null);
    if (!last) {
      goTo(step + 2);
      return;
    }
    setBusy(true);
    try {
      const data = {};
      for (const c of columns) {
        const v = (draft.data[c.id] ?? '').trim();
        if (v && isShown(c, draft.data)) data[c.id] = v;
      }
      await submit({ id: draft.id, assemblyId: assembly.id, data });
      setDraft(blank(assembly.id)); // nothing is answered now, so this also leads back to step 1
      setShowMore(false);
      setMsg({ ok: true, text: `Saved ${data.firstName} ${data.lastName}. You can start the next member.` });
    } catch (err) {
      setMsg({ text: `${err.message} Your answers are still here.` });
    } finally {
      setBusy(false);
    }
  }

  if (!assembly) {
    return (
      <div className="collect">
        <Header><h1>Which assembly are you collecting for?</h1></Header>
        <main className="wrap">
          <LoadState {...state} />
          {state.list?.length === 0 && <p className="msg">No assemblies have been added yet. Ask your admin to add one.</p>}
          {isStarted(draft.data) && (
            <p className="msg">
              You have an unfinished entry{draft.data.firstName || draft.data.lastName ? ` for ${[draft.data.firstName, draft.data.lastName].filter(Boolean).join(' ')}` : ''}. Choose an assembly to carry on with it, or{' '}
              <button type="button" className="link" onClick={() => { setDiscarded(draft); setDraft(blank()); }}>discard it</button>.
            </p>
          )}
          {discarded && !isStarted(draft.data) && (
            <p className="msg" role="status">Entry discarded. <button type="button" className="link" onClick={() => { setDraft(discarded); setDiscarded(null); }}>Undo</button></p>
          )}
          <div className="choices">{state.list?.map((a) => (
            <button type="button" className="choice" key={a.id} onClick={() => chooseAssembly(a.id)}>
              {a.name}
              <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9 5l7 7-7 7" /></svg>
            </button>
          ))}</div>
        </main>
      </div>
    );
  }

  const shown = steps[step].questions.filter((q) => isShown(q, draft.data));
  // Extra questions stay folded away until asked for, or until one of them has an answer.
  const extras = shown.filter((q) => q.extra);
  const folded = extras.length > 0 && !showMore && !extras.some((q) => draft.data[q.id]);

  return (
    <div className="collect">
      <Header>
        <p>{assembly.name}, step {step + 1} of {steps.length}</p>
        <h1>{steps[step].title}</h1>
        <div className="progress" aria-hidden="true">{steps.map((s, i) => <i key={s.title} className={i <= step ? 'on' : ''} />)}</div>
      </Header>
      <form className="wrap" onSubmit={next}>
        {msg?.ok && step === 0 && <p className="msg good" role="status">{msg.text}</p>}
        <div className="questions" key={step}>
          {shown.filter((q) => !(folded && q.extra)).map((q) => (
            <Question key={q.id} q={q} data={draft.data}
              onChange={(v) => setDraft((d) => ({ ...d, data: { ...d.data, [q.id]: v } }))} />
          ))}
          {folded && <button type="button" className="more" onClick={() => setShowMore(true)}>Show {extras.length} optional fields</button>}
          {shown.some((q) => q.required) && <p className="hint">Fields marked * are required.</p>}
        </div>
        {msg && !msg.ok && last && <p className="msg bad" role="alert">{msg.text}</p>}
        <div className="nav">
          <button type="button" className="quiet" disabled={busy} onClick={() => { setMsg(null); goTo(step); }}>Back</button>
          <button disabled={busy}>{busy ? 'Saving…' : last ? 'Save member' : 'Next'}</button>
        </div>
      </form>
    </div>
  );
}
