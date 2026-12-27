import { useEffect, useRef, useState } from 'react';
import { getMember, submit, updateMember } from './api.js';
import { after, answers, canUndo, isStarted, isUpdate, mergeLatest, nameOf, open, readDraft, splitName, writeDraft } from './draft.js';
import { dateProblem } from './dates.js';
import { isShown, steps } from './questions.js';
import Header from './Header.jsx';
import LoadState from './LoadState.jsx';
import MemberSearch from './MemberSearch.jsx';
import Question from './Question.jsx';
import { useAssemblies } from './useAssemblies.js';
import { go, push, useHash } from './useHash.js';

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
  return isShown(q, data) && (v ? (q.type === 'email' && !v.includes('@')) || (q.type === 'date' && dateProblem(q, data) !== '') : q.required);
};

export default function Collect() {
  const state = useAssemblies();
  const [draft, setDraft] = useState(readDraft);
  const [showMore, setShowMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const formRef = useRef(null);
  const [discarded, setDiscarded] = useState(null);
  useEffect(() => { writeDraft(draft); }, [draft]);

  const screen = screenOf(useHash());
  const firstBlocked = steps.findIndex((s) => s.questions.some(isBlocked(draft.data)));
  const step = Math.min(Math.max(screen - 1, 0), firstBlocked < 0 ? steps.length : firstBlocked);
  useEffect(() => { window.scrollTo(0, 0); }, [step]);
  // After a save, or a Forward that would skip a question, the history has to follow the step that is showing.
  useEffect(() => { if (screen > step + 1) goTo(step + 1); }, [screen, step]);

  const assembly = screen > 0 && state.list?.find((a) => String(a.id) === String(draft.assemblyId));
  const last = step === steps.length - 1;

  const updating = isUpdate(draft);
  // A member being updated can be saved from any step, once nothing further on still needs an answer.
  const canSaveNow = updating && !last && !steps.slice(step + 1).some((s) => s.questions.some(isBlocked(draft.data)));

  function chooseAssembly(a) {
    if (updating && (a.id !== draft.assemblyId || !isStarted(draft))) {
      if (isStarted(draft)) {
        setMsg({ text: `Finish or discard your changes to ${nameOf(draft.data)} first.` });
        return;
      }
      setDraft(after(draft, a.id));
    } else {
      setDraft({ ...draft, assemblyId: a.id });
    }
    setMsg(null);
    setDiscarded(null);
    goTo(1);
  }

  function pick(member) {
    setDraft(open(member, isStarted(draft) ? draft : undefined));
    setDiscarded(null);
    setShowMore(true);
    setMsg(null);
    window.scrollTo(0, 0);
  }

  function addNamed(text) {
    setDraft((d) => ({ ...d, data: { ...d.data, ...splitName(text) } }));
    setMsg(null);
    formRef.current.scrollIntoView();
    formRef.current.querySelector('select, input').focus({ preventScroll: true });
  }

  // Leaves the entry without saving.
  function giveUp() {
    setDiscarded(isStarted(draft) ? draft : null);
    setDraft(after(draft));
    setShowMore(false);
    setMsg(null);
  }

  async function save() {
    setBusy(true);
    const data = answers(draft);
    const name = nameOf(data);
    try {
      if (updating) await updateMember(draft.id, draft.version, data);
      else await submit({ id: draft.id, assemblyId: assembly.id, data });
      const next = after(draft, assembly.id);
      setDraft(next);
      setDiscarded(null);
      setShowMore(false);
      setMsg({ ok: true, text: `${updating ? 'Updated' : 'Saved'} ${name}. You can ${isStarted(next) ? 'carry on with the entry you started' : 'start the next member'}.` });
      goTo(1);
    } catch (err) {
      if (updating && err.status === 409) await takeLatest();
      else setMsg({ step, text: `${err.message} Your answers are still here.` });
    } finally {
      setBusy(false);
    }
  }

  async function takeLatest() {
    try {
      const { draft: merged, clashes } = mergeLatest(draft, await getMember(draft.id));
      setDraft(merged);
      setMsg({ step, text: `Someone else changed this member while you had it open, so nothing was saved yet. Their changes are now in the form${
        clashes.length ? `. You both changed ${clashes.join(', ')}, and the form shows their answer` : ', together with yours'}. Check it, then save again.` });
    } catch (err) {
      setMsg({ step, text: `${err.message} Your answers are still here.` });
    }
  }

  function submitForm(e) {
    e.preventDefault();
    setMsg(null);
    if (last || e.nativeEvent.submitter?.value === 'save') save();
    else goTo(step + 2);
  }

  const undo = canUndo(discarded, draft) && (
    <p className="msg" role="status">{isUpdate(discarded) ? 'Changes' : 'Entry'} discarded. <button type="button" className="link" onClick={() => { setDraft(discarded); setDiscarded(null); }}>Undo</button></p>
  );

  if (!assembly) {
    return (
      <div className="collect">
        <Header><h1>Which assembly are you collecting for?</h1></Header>
        <main className="wrap">
          <LoadState {...state} />
          {state.list?.length === 0 && <p className="msg">No assemblies have been added yet. Ask your admin to add one.</p>}
          {msg && !msg.ok && <p className="msg bad" role="alert">{msg.text}</p>}
          {isStarted(draft) && (
            <p className="msg">
              {updating
                ? `You have unsaved changes to ${nameOf(draft.data)}. Choose ${state.list?.find((a) => a.id === draft.assemblyId)?.name ?? 'the same assembly'} to carry on, or `
                : `You have an unfinished entry${nameOf(draft.data) && ` for ${nameOf(draft.data)}`}. Choose an assembly to carry on with it, or `}
              <button type="button" className="link" onClick={giveUp}>discard {updating ? 'them' : 'it'}</button>.
            </p>
          )}
          {undo}
          <div className="choices">{state.list?.map((a) => (
            <button type="button" className="choice" key={a.id} onClick={() => chooseAssembly(a)}>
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
        <p>{assembly.name}, {updating && `updating ${nameOf(draft.original)}, `}step {step + 1} of {steps.length}</p>
        <h1>{steps[step].title}</h1>
        <div className="progress" aria-hidden="true">{steps.map((s, i) => <i key={s.title} className={i <= step ? 'on' : ''} />)}</div>
      </Header>
      {step === 0 && (msg?.ok || undo) && (
        <div className="wrap notes">
          {msg?.ok && <p className="msg good" role="status">{msg.text}</p>}
          {undo}
        </div>
      )}
      {step === 0 && !updating && <MemberSearch key={`${assembly.id}-${draft.id}`} assembly={assembly} onPick={pick}
        onAdd={isStarted(draft) ? undefined : addNamed} />}
      <form className="wrap" ref={formRef} onSubmit={submitForm}>
        {step === 0 && updating && (
          <p className="msg">
            {nameOf(draft.original)} is already saved. Correct or complete the details, then save. Or{' '}
            <button type="button" className="link" disabled={busy} onClick={giveUp}>add a new member instead</button>.
          </p>
        )}
        {step === 0 && !updating && <h2>Add a new member</h2>}
        <div className="questions" key={step}>
          {shown.filter((q) => !(folded && q.extra)).map((q) => (
            <Question key={q.id} q={q} data={draft.data}
              onChange={(v) => setDraft((d) => ({ ...d, data: { ...d.data, [q.id]: v } }))} />
          ))}
          {folded && <button type="button" className="more" onClick={() => setShowMore(true)}>Show {extras.length} optional fields</button>}
          {shown.some((q) => q.required) && <p className="hint">Fields marked * are required.</p>}
        </div>
        {msg && !msg.ok && msg.step === step && <p className="msg bad" role="alert">{msg.text}</p>}
        <div className="nav">
          <button type="button" className="quiet" disabled={busy} onClick={() => { setMsg(null); goTo(step); }}>Back</button>
          <button disabled={busy}>{!last ? 'Next' : busy ? 'Saving…' : updating ? 'Save changes' : 'Save member'}</button>
          {canSaveNow && <button value="save" className="dark" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>}
        </div>
      </form>
    </div>
  );
}
