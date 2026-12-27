import { useState } from 'react';

// Lets the admin put a member in another assembly. `onMove` does the moving and shows the result.
export default function MoveMember({ assembly, assemblies, entry, onMove }) {
  const [to, setTo] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const others = assemblies.filter((a) => a.id !== assembly.id);

  async function move(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onMove(entry, assembly, others.find((a) => String(a.id) === to));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  if (to === null) {
    return (
      <p className="move">In {assembly.name}. {others.length > 0 && (
        <button type="button" className="link" onClick={() => setTo('')}>Move to another assembly</button>
      )}</p>
    );
  }
  return (
    <form className="move" onSubmit={move}>
      <label className="field">Move from {assembly.name} to
        <select value={to} required disabled={busy} onChange={(e) => setTo(e.target.value)}>
          <option value="">Choose…</option>
          {others.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </label>
      {error && <p className="msg bad" role="alert">{error}</p>}
      <div>
        <button disabled={busy}>{busy ? 'Moving…' : 'Move member'}</button>
        <button type="button" className="quiet" disabled={busy} onClick={() => { setTo(null); setError(''); }}>Cancel</button>
      </div>
    </form>
  );
}
