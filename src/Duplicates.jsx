import { useState } from 'react';
import { resolveDuplicates } from './api.js';
import Header from './Header.jsx';
import { labelOf, showDate } from './importRows.js';
import LoadState from './LoadState.jsx';
import { columns } from './questions.js';
import { go } from './useHash.js';

const added = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const fullName = (d) => [d.title, d.firstName, d.middleName, d.lastName].filter(Boolean).join(' ');
const show = (column, value) => (value && column.type === 'date' ? showDate(value) : value);
const list = new Intl.ListFormat('en-GB');

// People with the same name, birth date and assembly, side by side. Nothing is deleted until the admin confirms it.
// `decided` means the admin already chose to keep them all, which can still be changed here.
function Group({ members, assembly, decided, onDone }) {
  const [ticked, setTicked] = useState(() => members.map((m) => m.id));
  const [asking, setAsking] = useState(null); // the ids to keep, while the admin confirms deleting the rest
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const pair = members.length === 2;
  const all = members.map((m) => m.id);
  const used = columns.filter((c) => members.some((m) => m.data[c.id]));
  const differs = (c) => members.some((m) => m.data[c.id] !== members[0].data[c.id]);
  const different = used.filter(differs);
  const same = used.filter((c) => !differs(c));
  const record = (m) => `record ${members.indexOf(m) + 1}`;

  async function save(keepIds) {
    const version = ({ id, version }) => ({ id, version });
    const keep = members.filter((m) => keepIds.includes(m.id));
    const remove = members.filter((m) => !keepIds.includes(m.id));
    setBusy(true);
    setError('');
    try {
      await resolveDuplicates(keep.map(version), remove.map(version));
      const name = fullName(members[0].data);
      await onDone(remove.length
        ? `Kept ${list.format(keep.map(record))} and deleted ${list.format(remove.map(record))} for ${name}.`
        : `Kept ${pair ? 'both' : `all ${members.length}`} records for ${name}. They are now under “Kept earlier”.`);
    } catch (err) {
      setBusy(false);
      // Someone changed these records first, so the latest ones have to be shown before choosing again.
      if (err.status === 409) await onDone(err.message, false);
      else setError(err.message);
    }
  }

  const choose = (keepIds) => (keepIds.length === all.length ? save(keepIds) : setAsking(keepIds));
  const kept = members.filter((m) => asking?.includes(m.id));
  const removed = members.filter((m) => asking && !asking.includes(m.id));
  // Answers that no kept record has, so deleting would lose them.
  const lost = removed.flatMap((m) => different
    .filter((c) => m.data[c.id] && !kept.some((k) => k.data[c.id] === m.data[c.id]))
    .map((c) => ({ key: `${m.id}.${c.id}`, label: labelOf(c), value: show(c, m.data[c.id]), record: record(m) })));

  const table = (cols, caption) => (
    <div className="compare" tabIndex={0} role="region" aria-label={caption}>
      <table style={{ minWidth: `${(members.length + 1) * 90}px` }}>
        <caption>{caption}</caption>
        <thead>
          <tr><td />{members.map((m) => <th key={m.id} scope="col">{`Record ${members.indexOf(m) + 1}`}<small>Added {added.format(new Date(m.createdAt))}</small></th>)}</tr>
        </thead>
        <tbody>{cols.map((c) => (
          <tr key={c.id}><th scope="row">{labelOf(c)}</th>{members.map((m) => <td key={m.id}>{show(c, m.data[c.id]) || <span className="hint">Empty</span>}</td>)}</tr>
        ))}</tbody>
      </table>
    </div>
  );

  return (
    <li className="panel">
      <h2>{fullName(members[0].data)}</h2>
      <p>{assembly?.name} · born {showDate(members[0].data.dateOfBirth)} · {members.length} records</p>
      {different.length ? table(different, 'Answers that differ') : <p className="same">Every answer is the same in {pair ? 'both' : 'all'} records.</p>}
      {same.length > 0 && <details><summary>Show the {same.length} answers that are the same</summary>{table(same, 'Answers that are the same')}</details>}

      {error && <p className="msg bad" role="alert">{error}</p>}
      {asking ? (
        <div className="confirm" role="group" aria-label="Confirm deleting">
          <p><b>Delete {list.format(removed.map(record))} for good?</b> This can’t be undone.</p>
          {lost.length > 0 && (
            <>
              <p>These answers are not in {list.format(kept.map(record))} and will be lost:</p>
              <ul>{lost.map((l) => <li key={l.key}>{l.label}: <b>{l.value}</b>{removed.length > 1 && ` (${l.record})`}</li>)}</ul>
            </>
          )}
          <div className="actions">
            <button type="button" className="dark" disabled={busy} onClick={() => save(asking)}>{busy ? 'Deleting…' : `Delete ${list.format(removed.map(record))}`}</button>
            <button type="button" className="quiet" disabled={busy} autoFocus onClick={() => { setAsking(null); setError(''); }}>Cancel</button>
          </div>
        </div>
      ) : pair ? (
        <div className="actions">
          {members.map((m) => <button key={m.id} type="button" className="quiet" disabled={busy} onClick={() => choose([m.id])}>Keep only {record(m)}</button>)}
          {!decided && <button type="button" disabled={busy} onClick={() => choose(all)}>{busy ? 'Saving…' : 'Keep both'}</button>}
        </div>
      ) : (
        <>
          <p className="same">Tick the records to keep.</p>
          <div className="actions">
            {members.map((m) => (
              <label key={m.id} className="tick">
                <input type="checkbox" checked={ticked.includes(m.id)} disabled={busy}
                  onChange={(e) => setTicked(all.filter((id) => (id === m.id ? e.target.checked : ticked.includes(id))))} />
                <span>Record {members.indexOf(m) + 1}</span>
              </label>
            ))}
          </div>
          <div className="actions">
            <button type="button" disabled={busy || !ticked.length || (decided && ticked.length === all.length)} onClick={() => choose(ticked)}>
              {busy ? 'Saving…' : ticked.length === all.length ? `Keep all ${all.length}` : `Keep ${ticked.length}, delete ${all.length - ticked.length}`}
            </button>
          </div>
        </>
      )}
    </li>
  );
}

// Every set of duplicates in the database: first those still to decide, then those kept earlier.
// `open` is the assembly to show, or undefined for all of them.
export default function Duplicates({ groups, assemblies, open, error, load }) {
  const [msg, setMsg] = useState(null);

  async function done(text, ok = true) {
    setMsg({ text, ok });
    await load();
    window.scrollTo(0, 0);
  }

  const section = (title, hint, some) => some.length > 0 && (
    <section>
      <h2 className="found">{title} ({some.length})</h2>
      <p className="hint">{hint}</p>
      {/* A record changed by a collector makes a new key, so a choice is never made on answers that are out of date. */}
      <ul className="groups">{some.map(({ assemblyId, members, kept }) => (
        <Group key={members.map((m) => `${m.id}.${m.version}`).join()} members={members} decided={kept} assembly={assemblies.find((a) => a.id === assemblyId)} onDone={done} />
      ))}</ul>
    </section>
  );

  return (
    <div className="admin">
      <Header>
        <div className="title">
          <button type="button" className="link" onClick={() => go(-1)}>Back</button>
          <h1>Duplicates{open && ` in ${open.name}`}</h1>
        </div>
      </Header>
      <main className="wrap duplicates">
        {msg && <p className={`msg ${msg.ok ? 'good' : 'bad'}`} role="status">{msg.text}</p>}
        {error && <LoadState error={error} load={load} />}
        {!groups && !error && <p className="msg">Looking for duplicates…</p>}
        {groups?.length === 0 && <p className="msg">No duplicates{open ? ` in ${open.name}` : ' in any assembly'}.</p>}
        {groups?.length > 0 && <p className="msg">These have the same name, date of birth and assembly. A middle name missing from one record still counts as the same name.</p>}
        {groups && section('To check', 'Choose which records to keep.', groups.filter((g) => !g.kept))}
        {groups && section('Kept earlier', 'You chose to keep all of these. If that was a mistake, you can still delete one.', groups.filter((g) => g.kept))}
      </main>
    </div>
  );
}
