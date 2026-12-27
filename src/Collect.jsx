import { useEffect, useState } from 'react';
import { submit } from './api.js';
import { columns, initialData, isShown, steps } from './questions.js';
import Header from './Header.jsx';
import LoadState from './LoadState.jsx';
import Question from './Question.jsx';
import { useAssemblies } from './useAssemblies.js';

const DRAFT = 'member-draft';
const blank = (assemblyId = '') => ({ id: crypto.randomUUID(), assemblyId, data: initialData() });

function readDraft() {
  try {
    return JSON.parse(localStorage.getItem(DRAFT)) ?? blank();
  } catch {
    return blank();
  }
}

export default function Collect() {
  const state = useAssemblies();
  const [draft, setDraft] = useState(readDraft);
  const [step, setStep] = useState(0);
  const [showMore, setShowMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  useEffect(() => {
    try { localStorage.setItem(DRAFT, JSON.stringify(draft)); } catch { /* storage is blocked: carry on without a draft */ }
  }, [draft]);

  const assembly = state.list?.find((a) => String(a.id) === String(draft.assemblyId));
  const last = step === steps.length - 1;

  function goTo(n) {
    setStep(n);
    window.scrollTo(0, 0);
  }

  function chooseAssembly(id) {
    setMsg(null);
    setDraft((d) => ({ ...d, assemblyId: id }));
    goTo(0);
  }

  async function next(e) {
    e.preventDefault();
    setMsg(null);
    if (!last) {
      goTo(step + 1);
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
      setDraft(blank(assembly.id));
      setShowMore(false);
      setMsg({ ok: true, text: `Saved ${data.firstName} ${data.lastName}. You can start the next member.` });
      goTo(0);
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
        {msg?.ok && <p className="msg good" role="status">{msg.text}</p>}
        <div className="questions" key={step}>
          {shown.filter((q) => !(folded && q.extra)).map((q) => (
            <Question key={q.id} q={q} data={draft.data}
              onChange={(v) => setDraft((d) => ({ ...d, data: { ...d.data, [q.id]: v } }))} />
          ))}
          {folded && <button type="button" className="more" onClick={() => setShowMore(true)}>Show {extras.length} optional fields</button>}
          {shown.some((q) => q.required) && <p className="hint">Fields marked * are required.</p>}
        </div>
        {msg && !msg.ok && <p className="msg bad" role="alert">{msg.text}</p>}
        <div className="nav">
          <button type="button" className="quiet" disabled={busy} onClick={() => { setMsg(null); if (step) goTo(step - 1); else chooseAssembly(''); }}>Back</button>
          <button disabled={busy}>{busy ? 'Saving…' : last ? 'Save member' : 'Next'}</button>
        </div>
      </form>
    </div>
  );
}
