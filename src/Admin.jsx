import { useDeferredValue, useMemo, useState } from 'react';
import { addAssembly, getSubmissions } from './api.js';
import { downloadCsv } from './csv.js';
import AssemblyName from './AssemblyName.jsx';
import Header from './Header.jsx';
import LoadState from './LoadState.jsx';
import Records from './Records.jsx';
import { matches, recordMatches } from './search.js';
import { useRecords } from './useRecords.js';

const members = (n) => `${n} ${n === 1 ? 'member' : 'members'}`;

export default function Admin() {
  const { list, records, error, updated, load } = useRecords();
  const [name, setName] = useState('');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState(null);
  const [adding, setAdding] = useState(false);
  const [downloading, setDownloading] = useState(null);
  const [msg, setMsg] = useState(null);

  async function add(e) {
    e.preventDefault();
    setAdding(true);
    setMsg(null);
    try {
      const saved = await addAssembly(name);
      setName('');
      setMsg({ ok: true, text: `Added ${saved.name}.` });
      await load();
    } catch (err) {
      setMsg({ text: err.message });
    } finally {
      setAdding(false);
    }
  }

  async function renamed(from, to) {
    setMsg({ ok: true, text: `Changed ${from} to ${to}.` });
    await load();
  }

  // Always fetches again, so the file has everything saved up to now.
  async function download(assembly) {
    setDownloading(assembly.id);
    setMsg(null);
    try {
      const entries = await getSubmissions(assembly.id);
      if (!entries.length) {
        setMsg({ text: `Nothing has been collected for ${assembly.name} yet.` });
        return;
      }
      downloadCsv(assembly.name, entries);
      setMsg({ ok: true, text: `Downloaded ${members(entries.length)} for ${assembly.name}.` });
    } catch (err) {
      setMsg({ text: err.message });
    } finally {
      setDownloading(null);
    }
  }

  function show(id) {
    setOpenId(id);
    setQuery('');
    setMsg(null);
    window.scrollTo(0, 0);
  }

  const downloadButton = (a) => (
    <button type="button" disabled={downloading === a.id} aria-label={`Download CSV for ${a.name}`} onClick={() => download(a)}>
      {downloading === a.id ? 'Downloading…' : 'Download CSV'}
    </button>
  );

  // Typing stays smooth because the results may follow a moment later.
  const q = useDeferredValue(query.trim());
  const open = list?.find((a) => a.id === openId);
  const found = useMemo(() => (open ? [open] : list ?? [])
    .flatMap((a) => (records[a.id] ?? []).map((entry, i) => ({ key: `${a.id}-${i}`, assembly: a, entry, time: Date.parse(entry.createdAt) })))
    .filter(({ entry }) => !q || recordMatches(entry.data, q))
    .sort((a, b) => b.time - a.time), [open, list, records, q]);
  const cards = (list ?? []).filter((a) => !q || matches(a.name, q));
  const loading = (open ? [open] : list ?? []).some((a) => !records[a.id]);

  return (
    <div className="admin">
      <Header>
        {open ? (
          <>
            <div className="title">
              <button type="button" className="link" onClick={() => show(null)}>All assemblies</button>
              <AssemblyName key={open.id} assembly={open} as="h1" onRenamed={renamed} />
            </div>
            {downloadButton(open)}
          </>
        ) : (
          <>
            <h1>Assemblies</h1>
            <form className="add" onSubmit={add}>
              <label className="field">Assembly name
                <input value={name} onChange={(e) => setName(e.target.value)} maxLength={200} required />
              </label>
              <button className="dark" disabled={adding}>{adding ? 'Adding…' : 'Add assembly'}</button>
            </form>
          </>
        )}
      </Header>
      <main className="wrap">
        {msg && <p className={`msg ${msg.ok ? 'good' : 'bad'}`} role="status">{msg.text}</p>}
        <LoadState list={list} error={error} load={load} />
        {list?.length === 0 && <p className="msg">No assemblies yet. Add the first one above.</p>}
        {list?.length > 0 && (
          <div className="search">
            <label className="field">{open ? `Search members in ${open.name}` : 'Search assemblies and members'}
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" />
            </label>
            {updated && <p className="hint">New records appear by themselves. Last checked {updated.toLocaleTimeString('en-GB')}.</p>}
          </div>
        )}
        {!open && cards.length > 0 && <ul className="cards">{cards.map((a) => (
          <li key={a.id}>
            <AssemblyName assembly={a} as="h2" onRenamed={renamed} />
            <p className="count"><b>{records[a.id]?.length ?? '–'}</b> {records[a.id]?.length === 1 ? 'member' : 'members'}</p>
            <button type="button" className="quiet" aria-label={`View records for ${a.name}`} onClick={() => show(a.id)}>View records</button>
            {downloadButton(a)}
          </li>
        ))}</ul>}
        {(open || q) && list?.length > 0 && (
          <section>
            <h2 className="found">{loading ? 'Loading records…' : q ? `${members(found.length)} found` : `${members(found.length)} collected`}</h2>
            <Records key={`${openId}-${q}`} items={found} showAssembly={!open} />
          </section>
        )}
      </main>
    </div>
  );
}
