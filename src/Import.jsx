import { useMemo, useState } from 'react';
import { getSubmissions, importMembers } from './api.js';
import Header from './Header.jsx';
import { labelOf, readMembers, review, showDate } from './importRows.js';
import LoadState from './LoadState.jsx';
import Question from './Question.jsx';
import Records from './Records.jsx';
import { go, push } from './useHash.js';

const MAX_MB = 10;
const BATCH = 1000; // the most rows the server takes at once
const NO_CHOICES = { answers: {}, orders: {}, wanted: {} };

const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const nameOf = (d) => [d.firstName, d.middleName, d.lastName].filter(Boolean).join(' ') || 'No name';
const Who = ({ row }) => <><b>{nameOf(row.data)}</b> <span className="hint">row {row.number}</span></>;

// Uploads a member sheet into one assembly: choose the file, check what was read, then save.
export default function Import({ assembly, saved, error, load }) {
  const [sheet, setSheet] = useState(null);
  const [choices, setChoices] = useState(NO_CHOICES);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState(null);
  const rows = useMemo(() => (sheet && saved ? review(sheet, choices, saved) : null), [sheet, choices, saved]);

  async function choose(e) {
    const file = e.target.files[0];
    e.target.value = ''; // so the same file can be chosen again after it is corrected
    if (!file) return;
    setMsg(null);
    setSheet(null);
    setChoices(NO_CHOICES);
    setBusy('reading');
    try {
      if (file.size > MAX_MB * 1024 * 1024) throw new Error(`This file is over ${MAX_MB} MB. Remove any pictures from it, or split it into smaller files.`);
      const read = await readMembers(new Uint8Array(await file.arrayBuffer()), assembly.id);
      if (!read.rows.length) throw new Error('There are no members under the headings in this file.');
      setSheet({ ...read, name: file.name });
    } catch (err) {
      setMsg({ text: err.message });
    } finally {
      setBusy('');
    }
  }

  async function save() {
    setBusy('saving');
    setMsg(null);
    let added = 0;
    try {
      // Checks against what is saved right now, because collectors may have added people since the last refresh.
      const ready = review(sheet, choices, await getSubmissions(assembly.id)).filter((r) => r.ready);
      const repeats = ready.filter((r) => r.status === 'duplicate').length;
      for (let i = 0; i < ready.length; i += BATCH) {
        added += (await importMembers(assembly.id, ready.slice(i, i + BATCH).map(({ id, data }) => ({ id, data })))).saved;
      }
      setMsg({ ok: true, text: `Saved ${count(added, 'member')} to ${assembly.name}.${repeats ? ` ${count(repeats, 'possible duplicate')} to check.` : ''}`, repeats });
    } catch (err) {
      setMsg({ text: `${added ? `Saved ${count(added, 'member')}, then stopped. ` : ''}${err.message} You can press Save again. No row is added twice.` });
    }
    await load();
    setBusy('');
    window.scrollTo(0, 0);
  }

  const answer = (number, id, value) => setChoices((c) => ({ ...c, answers: { ...c.answers, [number]: { ...c.answers[number], [id]: value } } }));
  const setOrders = (orders) => setChoices((c) => ({ ...c, orders: { ...c.orders, ...orders } }));
  const wantAll = (some, on) => setChoices((c) => ({ ...c, wanted: { ...c.wanted, ...Object.fromEntries(some.map((r) => [r.number, on])) } }));

  const whose = ({ match }) => (match.number ? `Row ${match.number}, ${nameOf(match.data)},` : `${nameOf(match.data)}, already saved,`);
  const ticks = (some) => (
    <ul className="checks">{some.map((row) => (
      <li key={row.number}>
        <label className="tick">
          <input type="checkbox" checked={row.chosen} onChange={(e) => wantAll([row], e.target.checked)} />
          <span>
            <Who row={row} />
            <small>
              {row.status === 'duplicate'
                ? `${whose(row)} was also born ${showDate(row.data.dateOfBirth)}.`
                : `${whose(row)} has date of birth ${row.match.data.dateOfBirth ? showDate(row.match.data.dateOfBirth) : 'unknown'}. This row has ${row.data.dateOfBirth ? showDate(row.data.dateOfBirth) : 'none'}.`}
            </small>
          </span>
        </label>
      </li>
    ))}</ul>
  );

  const picker = (
    <label className={`file ${busy ? 'off' : ''}`}>
      <input type="file" accept=".xlsx" disabled={Boolean(busy)} onChange={choose} />
      <span>{busy === 'reading' ? 'Reading…' : sheet ? 'Choose another file' : 'Choose Excel file'}</span>
    </label>
  );

  let body = null;
  if (sheet && !rows) body = error ? <LoadState error={error} load={load} /> : <p className="msg">Checking who is already saved…</p>;
  if (rows) {
    const active = rows.filter((r) => r.chosen);
    const ready = active.filter((r) => r.ready);
    const doubts = active.flatMap((row) => row.doubts.map((d) => ({ ...d, row, key: `${row.number}.${d.column.id}` })));
    const undecided = doubts.filter((d) => !d.order).length;
    const asking = active.filter((r) => r.questions.length);
    const missing = active.filter((r) => r.missing).length;
    const known = rows.filter((r) => r.status === 'saved');
    const alike = rows.filter((r) => r.status === 'alike');
    const twins = rows.filter((r) => r.status === 'duplicate');
    const twinsReady = ready.filter((r) => r.status === 'duplicate').length;
    const noted = active.filter((r) => r.notes.length);
    const example = doubts.find((d) => d.column.id === 'dateOfBirth') ?? doubts[0];

    body = (
      <>
        <section className="panel">
          <h2>{count(rows.length, 'member')} found in {sheet.name}</h2>
          <ul>
            <li>{count(ready.length, 'member')} ready to save</li>
            {undecided > 0 && <li>{count(undecided, 'date')} to check</li>}
            {missing > 0 && <li>{count(missing, 'member')} with a required answer missing</li>}
            {twins.length > 0 && <li>{count(twins.length, 'possible duplicate')}</li>}
            {alike.length > 0 && <li>{count(alike.length, 'member')} with the same name as someone, but another date of birth</li>}
            {known.length > 0 && <li>{count(known.length, 'row')} already uploaded, so left out</li>}
            {sheet.empty.length > 0 && <li>{count(sheet.empty.length, 'row')} with no name, birth date or phone, so left out: {sheet.empty.join(', ')}</li>}
            {sheet.ignored.length > 0 && <li>Not a member sheet column, so not saved: {sheet.ignored.join(', ')}</li>}
          </ul>
        </section>

        {doubts.length > 0 && (
          <section className="panel">
            <h2>Check {count(doubts.length, 'date')}</h2>
            <p>
              Excel may have swapped the day and the month in these.{' '}
              {sheet.leftAsText && `It could not read ${sheet.leftAsText} as a date in this file, which happens when it expects the month first. `}
              For example, is {nameOf(example.row.data)}’s {labelOf(example.column).toLowerCase()} {showDate(example.swapped)} or {showDate(example.read)}?
              {sheet.leftAsText && ' If the dates were typed day first, choose “Swap them all”.'}
            </p>
            <div className="actions">
              <button type="button" onClick={() => setOrders(Object.fromEntries(doubts.map((d) => [d.key, 'swapped'])))}>Swap them all</button>
              <button type="button" className="quiet" onClick={() => setOrders(Object.fromEntries(doubts.map((d) => [d.key, 'read'])))}>Keep them all as they are</button>
            </div>
            <ul className="checks">{doubts.map((d) => (
              <li key={d.key}>
                <fieldset className="pair">
                  <legend><Who row={d.row} /> {labelOf(d.column)}</legend>
                  <div>{[['swapped', d.swapped, 'Swapped'], ['read', d.read, 'As in Excel']].map(([order, date, hint]) => (
                    <label key={order}>
                      <input type="radio" name={d.key} checked={d.order === order} onChange={() => setOrders({ [d.key]: order })} />
                      <span>{showDate(date)}<small>{hint}</small></span>
                    </label>
                  ))}</div>
                </fieldset>
              </li>
            ))}</ul>
          </section>
        )}

        {asking.length > 0 && (
          <section className="panel">
            <h2>Complete {count(asking.length, 'member')}</h2>
            <p>Anyone still missing an answer marked * is left out when you save. You can fill it in here, or correct the Excel file and choose it again.</p>
            <ul className="checks">{asking.map((row) => (
              <li key={row.number}>
                {/* A form of its own keeps one member's Male/Female buttons apart from the next one's. */}
                <form onSubmit={(e) => e.preventDefault()}>
                  <p><Who row={row} /></p>
                  {row.questions.map(({ column, why }) => (
                    <div key={column.id}>
                      <p className="hint">{why}</p>
                      <Question q={column} data={{ ...row.data, [column.id]: choices.answers[row.number]?.[column.id] ?? '' }} onChange={(v) => answer(row.number, column.id, v)} />
                    </div>
                  ))}
                </form>
              </li>
            ))}</ul>
          </section>
        )}

        {twins.length > 0 && (
          <section className="panel">
            <h2>{count(twins.length, 'possible duplicate')}</h2>
            <p>These have the same name and date of birth as someone in this assembly or higher up in the file. They will be saved, and then you choose which to keep under “Check duplicates”. Untick anyone you don’t want to save.</p>
            <div className="actions">
              <button type="button" className="quiet" onClick={() => wantAll(twins, false)}>Leave them all out</button>
              <button type="button" className="quiet" onClick={() => wantAll(twins, true)}>Save them all</button>
            </div>
            {ticks(twins)}
          </section>
        )}

        {alike.length > 0 && (
          <section className="panel">
            <h2>{count(alike.length, 'member')} with another date of birth</h2>
            <p>Someone has the same name but a different date of birth. They are left out unless you tick them.</p>
            {ticks(alike)}
          </section>
        )}

        {noted.length > 0 && (
          <section className="panel">
            <h2>Worth a look</h2>
            <p>These don’t stop the save.</p>
            <ul>{noted.map((row) => <li key={row.number}><Who row={row} /> {row.notes.join(' ')}</li>)}</ul>
          </section>
        )}

        {active.length > 0 && (
          <div className="save">
            <button type="button" disabled={Boolean(busy) || undecided > 0 || !ready.length} onClick={save}>
              {busy === 'saving' ? 'Saving…' : `Save ${count(ready.length + (undecided ? active.filter((r) => !r.missing && !r.ready).length : 0), 'member')}`}
            </button>
            {twinsReady > 0 && <p className="hint">This includes {count(twinsReady, 'possible duplicate')}.</p>}
            {undecided > 0 && <p className="hint">Check the {count(undecided, 'date')} above first.</p>}
            {missing > 0 && <p className="hint">{count(missing, 'member')} will be left out until the missing answers are filled in.</p>}
          </div>
        )}

        {active.length > 0 && (
          <section>
            <h2 className="found">What will be saved</h2>
            <p className="hint">Open anyone to see every answer. Typed answers are saved in capital letters.</p>
            <Records items={active.filter((r) => !r.missing).map((r) => ({ key: r.number, assembly, entry: r }))} />
          </section>
        )}
      </>
    );
  }

  return (
    <div className="admin">
      <Header>
        <div className="title">
          <button type="button" className="link" onClick={() => go(-1)}>Back to records</button>
          <h1>Upload records to {assembly.name}</h1>
        </div>
        {picker}
      </Header>
      <main className="wrap import">
        {msg && <p className={`msg ${msg.ok ? 'good' : 'bad'}`} role="status">{msg.text} {msg.repeats > 0 && <button type="button" className="link" onClick={() => { push(`duplicates-${assembly.id}`); window.scrollTo(0, 0); }}>Check duplicates</button>}</p>}
        {!sheet && <p className="msg">Choose an Excel file with the same headings as the member sheet. You will see what was read before anything is saved.</p>}
        {body}
      </main>
    </div>
  );
}
