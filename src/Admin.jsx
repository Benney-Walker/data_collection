import { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { addAssembly, getSubmissions, logout, moveMember } from './api.js';
import { downloadCsv } from './csv.js';
import AssemblyName from './AssemblyName.jsx';
import Duplicates from './Duplicates.jsx';
import Header from './Header.jsx';
import Import from './Import.jsx';
import Kids from './Kids.jsx';
import LoadState from './LoadState.jsx';
import Records from './Records.jsx';
import { matches, recordMatches } from './search.js';
import { downloadXlsx } from './xlsx.js';
import { useRecords } from './useRecords.js';
import { go, push, useHash } from './useHash.js';

const members = (n) => `${n} ${n === 1 ? 'member' : 'members'}`;

// The assembly whose records are open is named in the address, as #assembly-3. Its upload screen is #import-3 and its
// duplicates are #duplicates-3. #duplicates alone shows those of every assembly. #kids filters everyone by age and dedication.
const openIn = (hash) => /^(?:assembly|import|duplicates)-(\d+)$/.exec(hash)?.[1] ?? null;

export default function Admin() {
  const { list, records, duplicates, error, updated, load } = useRecords();
  const [name, setName] = useState('');
  const hash = useHash();
  const openId = openIn(hash);
  // A search and a message belong to the screen they were made on.
  const [search, setSearch] = useState({ on: null, text: '' });
  const query = search.on === openId ? search.text : '';
  const [adding, setAdding] = useState(false);
  const [downloading, setDownloading] = useState(null);
  const [message, setMessage] = useState(null);
  const msg = message?.on === openId ? message : null;
  const setMsg = (m) => setMessage(m && { ...m, on: openId });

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

  const move = useCallback(async (entry, from, to) => {
    const name = [entry.data.firstName, entry.data.lastName].filter(Boolean).join(' ');
    const { duplicate } = await moveMember(entry.id, from.id, to.id);
    await load();
    setMessage({
      on: openIn(window.location.hash.slice(1)),
      ok: true,
      text: `Moved ${name} from ${from.name} to ${to.name}.${duplicate ? ` Someone with the same name and date of birth is already in ${to.name}, so check the duplicates there.` : ''}`,
      undo: [entry, to, from],
    });
    window.scrollTo(0, 0);
  }, [load]);

  // Always fetches again, so the file has everything saved up to now.
  async function download(assembly, save) {
    setDownloading(assembly.id);
    setMsg(null);
    try {
      const entries = await getSubmissions(assembly.id);
      if (!entries.length) {
        setMsg({ text: `Nothing has been collected for ${assembly.name} yet.` });
        return;
      }
      save(assembly.name, entries);
      setMsg({ ok: true, text: `Downloaded ${members(entries.length)} for ${assembly.name}.` });
    } catch (err) {
      setMsg({ text: err.message });
    } finally {
      setDownloading(null);
    }
  }

  async function undoMove() {
    setMsg({ ...msg, undo: null });
    try {
      await move(...msg.undo);
    } catch (err) {
      setMsg({ text: err.message });
    }
  }

  function show(id) {
    setMsg(null);
    push(`assembly-${id}`);
    window.scrollTo(0, 0);
  }

  // From the list, the records go in the history first, so Back leads to them after an upload.
  function upload(id) {
    if (openId === null) show(id);
    setMsg(null);
    push(`import-${id}`);
    window.scrollTo(0, 0);
  }

  function showKids() {
    setMsg(null);
    push('kids');
    window.scrollTo(0, 0);
  }

  function showDuplicates() {
    setMsg(null);
    push(openId === null ? 'duplicates' : `duplicates-${openId}`);
    window.scrollTo(0, 0);
  }

  const uploadButton = (a, className) => (
    <button type="button" className={className} aria-label={`Upload Excel records to ${a.name}`} onClick={() => upload(a.id)}>Upload Excel</button>
  );

  const downloadButtons = (a) => (
    <div className="downloads">
      <button type="button" disabled={downloading === a.id} aria-label={`Download Excel for ${a.name}`} onClick={() => download(a, downloadXlsx)}>
        {downloading === a.id ? 'Downloading…' : 'Download Excel'}
      </button>
      <button type="button" className="link" disabled={downloading === a.id} aria-label={`Download CSV for ${a.name}`} onClick={() => download(a, downloadCsv)}>Download CSV</button>
    </div>
  );

  // Typing stays smooth because the results may follow a moment later.
  const q = useDeferredValue(query.trim());
  const open = list?.find((a) => String(a.id) === openId);
  const found = useMemo(() => (open ? [open] : list ?? [])
    .flatMap((a) => (records[a.id] ?? []).map((entry, i) => ({ key: entry.id ?? `${a.id}-${i}`, assembly: a, entry, time: Date.parse(entry.createdAt) })))
    .filter(({ entry }) => !q || recordMatches(entry.data, q))
    .sort((a, b) => b.time - a.time), [open, list, records, q]);
  const cards = (list ?? []).filter((a) => !q || matches(a.name, q));
  const loading = (open ? [open] : list ?? []).some((a) => !records[a.id]);

  if (open && hash.startsWith('import-')) return <Import key={open.id} assembly={open} saved={records[open.id]} error={error} load={load} />;

  if (hash === 'kids') return <Kids list={list} records={records} error={error} load={load} />;

  // Always on the page, so sets that were kept by mistake can still be found.
  const groups = open ? duplicates?.filter((g) => g.assemblyId === open.id) : duplicates;
  const undecided = groups?.filter((g) => !g.kept).length;
  if (hash === 'duplicates' || (open && hash.startsWith('duplicates-'))) {
    return <Duplicates key={hash} groups={list && groups} assemblies={list ?? []} open={open} error={error} load={load} />;
  }

  return (
    <div className="admin">
      <Header>
        {open ? (
          <>
            <div className="title">
              <button type="button" className="link" onClick={() => go(-1)}>All assemblies</button>
              <AssemblyName key={open.id} assembly={open} as="h1" onRenamed={renamed} />
            </div>
            {uploadButton(open, 'upload')}
            {downloadButtons(open)}
          </>
        ) : (
          <>
            <div className="title">
              <h1>Assemblies</h1>
              <button type="button" className="link" onClick={() => logout().catch((e) => setMsg({ text: e.message }))}>Log out</button>
            </div>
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
        {msg && <p className={`msg ${msg.ok ? 'good' : 'bad'}`} role="status">{msg.text}{msg.undo && <> <button type="button" className="link" onClick={undoMove}>Undo</button></>}</p>}
        <LoadState list={list} error={error} load={load} />
        {!open && list?.length > 0 && (
          <div className="notice">
            <p><b>Kids and dedications:</b> filter by dedicated or not, date of dedication and age.</p>
            <button type="button" onClick={showKids}>Find kids</button>
          </div>
        )}
        {list?.length > 0 && (
          <div className="notice">
            <p>{!groups ? 'Looking for duplicates…' : undecided ? <><b>{undecided} possible {undecided === 1 ? 'duplicate' : 'duplicates'}</b> to check: same name, date of birth and assembly.</>
              : groups.length ? `No new duplicates to check. ${groups.length} kept earlier.` : 'No duplicates.'}</p>
            <button type="button" className={undecided ? '' : 'quiet'} onClick={showDuplicates}>{undecided ? 'Check duplicates' : 'Open duplicates page'}</button>
          </div>
        )}
        {list?.length === 0 && <p className="msg">No assemblies yet. Add the first one above.</p>}
        {list?.length > 0 && (
          <div className="search">
            <label className="field">{open ? `Search members in ${open.name}` : 'Search assemblies and members'}
              <input type="search" value={query} onChange={(e) => setSearch({ on: openId, text: e.target.value })} autoComplete="off" />
            </label>
            {updated && <p className="hint">New records appear by themselves. Last checked {updated.toLocaleTimeString('en-GB')}.</p>}
          </div>
        )}
        {!open && cards.length > 0 && <ul className="cards">{cards.map((a) => (
          <li key={a.id}>
            <AssemblyName assembly={a} as="h2" onRenamed={renamed} />
            <p className="count"><b>{records[a.id]?.length ?? '–'}</b> {records[a.id]?.length === 1 ? 'member' : 'members'}</p>
            <button type="button" className="quiet" aria-label={`View records for ${a.name}`} onClick={() => show(a.id)}>View records</button>
            {uploadButton(a, 'quiet')}
            {downloadButtons(a)}
          </li>
        ))}</ul>}
        {(open || q) && list?.length > 0 && (
          <section>
            <h2 className="found">{loading ? 'Loading records…' : q ? `${members(found.length)} found` : `${members(found.length)} collected`}</h2>
            <Records key={`${openId}-${q}`} items={found} showAssembly={!open} assemblies={list} onMove={move} />
          </section>
        )}
      </main>
    </div>
  );
}
