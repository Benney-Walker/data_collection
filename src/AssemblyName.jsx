import { useState } from 'react';
import { renameAssembly } from './api.js';

// The assembly's name as a heading, with a button that turns it into a form.
export default function AssemblyName({ assembly, as: Heading, onRenamed }) {
  const [name, setName] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function close() {
    setName(null);
    setError('');
  }

  async function save(e) {
    e.preventDefault();
    if (name.trim() === assembly.name) {
      close();
      return;
    }
    setBusy(true);
    setError('');
    try {
      const saved = await renameAssembly(assembly.id, name.trim());
      await onRenamed(assembly.name, saved.name);
      close();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (name === null) {
    return (
      <div className="name">
        <Heading>{assembly.name}</Heading>
        <button type="button" className="link" aria-label={`Edit name of ${assembly.name}`} onClick={() => setName(assembly.name)}>Edit name</button>
      </div>
    );
  }
  return (
    <form className="rename" onSubmit={save} onKeyDown={(e) => e.key === 'Escape' && !busy && close()}>
      <label className="field">New name
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={200} required autoFocus />
      </label>
      {error && <p className="msg bad" role="alert">{error}</p>}
      <div>
        <button className="dark" disabled={busy}>{busy ? 'Saving…' : 'Save name'}</button>
        <button type="button" className="quiet" disabled={busy} onClick={close}>Cancel</button>
      </div>
    </form>
  );
}
