import { useEffect, useState } from 'react';
import { addAssembly, getSubmissions } from './api.js';
import { downloadCsv } from './csv.js';
import Header from './Header.jsx';
import LoadState from './LoadState.jsx';
import { useAssemblies } from './useAssemblies.js';

function AssemblyCard({ assembly, onMessage }) {
  const [count, setCount] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    // If this fails the count stays a dash, and Download reports the problem.
    getSubmissions(assembly.id).then((entries) => setCount(entries.length), () => {});
  }, [assembly.id]);

  // Always fetches again, so the file has everything saved up to now.
  async function download() {
    setBusy(true);
    onMessage(null);
    try {
      const entries = await getSubmissions(assembly.id);
      setCount(entries.length);
      if (!entries.length) {
        onMessage({ text: `Nothing has been collected for ${assembly.name} yet.` });
        return;
      }
      downloadCsv(assembly.name, entries);
      onMessage({ ok: true, text: `Downloaded ${entries.length} ${entries.length === 1 ? 'member' : 'members'} for ${assembly.name}.` });
    } catch (err) {
      onMessage({ text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <li>
      <h2>{assembly.name}</h2>
      <p className="count"><b>{count ?? '–'}</b> {count === 1 ? 'member' : 'members'}</p>
      <button type="button" disabled={busy} aria-label={`Download CSV for ${assembly.name}`} onClick={download}>{busy ? 'Downloading…' : 'Download CSV'}</button>
    </li>
  );
}

export default function Admin() {
  const state = useAssemblies();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  async function add(e) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const saved = await addAssembly(name);
      setName('');
      setMsg({ ok: true, text: `Added ${saved.name}.` });
      await state.load();
    } catch (err) {
      setMsg({ text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin">
      <Header>
        <h1>Assemblies</h1>
        <form className="add" onSubmit={add}>
          <label className="field">Assembly name
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={200} required />
          </label>
          <button className="dark" disabled={busy}>{busy ? 'Adding…' : 'Add assembly'}</button>
        </form>
      </Header>
      <main className="wrap">
        {msg && <p className={`msg ${msg.ok ? 'good' : 'bad'}`} role="status">{msg.text}</p>}
        <LoadState {...state} />
        {state.list?.length === 0 && <p className="msg">No assemblies yet. Add the first one above.</p>}
        {state.list?.length > 0 && <ul className="cards">{state.list.map((a) => <AssemblyCard key={a.id} assembly={a} onMessage={setMsg} />)}</ul>}
      </main>
    </div>
  );
}
