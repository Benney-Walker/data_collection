import { useEffect, useState } from 'react';
import { getMember, searchMembers } from './api.js';

const LIMIT = 20;

export default function MemberSearch({ assembly, onPick, onAdd }) {
  const [text, setText] = useState('');
  const [found, setFound] = useState(null); // { q, members } or { q, error }
  const [opening, setOpening] = useState(null);
  const [error, setError] = useState('');
  const q = text.trim();
  const isLongEnough = q.length >= 2;

  useEffect(() => {
    if (!isLongEnough) return undefined;
    let stale = false;
    const timer = setTimeout(() => {
      searchMembers(assembly.id, q).then(
        (members) => { if (!stale) setFound({ q, members }); },
        (e) => { if (!stale) setFound({ q, error: e.message }); },
      );
    }, 300);
    return () => { stale = true; clearTimeout(timer); };
  }, [assembly.id, q, isLongEnough]);

  async function pick(member) {
    setOpening(member.id);
    setError('');
    try {
      onPick(await getMember(member.id));
    } catch (e) {
      setError(e.message);
      setOpening(null);
    }
  }

  // Not offered while another new member is half filled in, because the name would go into that entry.
  const addButton = onAdd && (
    <button type="button" className="more" onClick={() => { onAdd(q); setText(''); }}>Add “{q}” as a new member</button>
  );

  const problem = error || (isLongEnough && found?.error);
  return (
    <section className="wrap find">
      <label className="field">Already saved? Search by name
        <input type="search" value={text} maxLength={100} autoComplete="off" onChange={(e) => { setText(e.target.value); setError(''); }} />
      </label>
      {problem && <p className="msg bad" role="alert">{problem}</p>}
      {isLongEnough && !problem && (
        <div aria-live="polite">
          {found?.q !== q && !found?.members?.length && <p className="hint">Searching…</p>}
          {found?.q === q && !found.members.length && <p className="hint">No one called “{q}” is saved in {assembly.name} yet.{!onAdd && ' You can add them once the entry below is saved.'}</p>}
          {found?.members?.length > 0 && <ul>{found.members.map((m) => (
            <li key={m.id}>
              <button type="button" className="choice" disabled={opening !== null} onClick={() => pick(m)}>
                <span>
                  <b>{[m.title, m.firstName, m.middleName, m.lastName].filter(Boolean).join(' ')}</b>
                  <small>{opening === m.id ? 'Opening…' : [m.gender, m.birthYear && `born ${m.birthYear}`].filter(Boolean).join(', ')}</small>
                </span>
              </button>
            </li>
          ))}</ul>}
          {found?.members?.length >= LIMIT && <p className="hint">Showing the first {LIMIT}. Type more of the name to narrow it down.</p>}
          {found?.q === q && addButton}
        </div>
      )}
    </section>
  );
}
