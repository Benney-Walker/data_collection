import { useMemo, useState } from 'react';
import { downloadCsv } from './csv.js';
import DateField from './DateField.jsx';
import Header from './Header.jsx';
import { showDate } from './importRows.js';
import { dedication, filterKids } from './kids.js';
import LoadState from './LoadState.jsx';
import { columns } from './questions.js';
import Records from './Records.jsx';
import { go } from './useHash.js';
import { downloadXlsx } from './xlsx.js';

const START = { under: '13', assemblyId: '', dedicated: 'Yes', from: '', to: '' };
const FROM = { id: 'from', label: 'Dedicated from', type: 'date' };
const TO = { id: 'to', label: 'Dedicated up to', type: 'date' };
// The people can come from several assemblies, so the file says which.
const fileColumns = [{ id: 'assembly', label: 'Assembly' }, ...columns];

const describe = (data) => [
  data.dateOfBirth && `born ${showDate(data.dateOfBirth)}`,
  { Yes: data.dedicationDate ? `dedicated ${showDate(data.dedicationDate)}` : 'dedicated, no date', No: 'not dedicated' }[dedication(data)]
    ?? 'dedication not answered',
];

const byDate = (a, b) => (b.entry.data.dedicationDate ?? '').localeCompare(a.entry.data.dedicationDate ?? '');

// Everyone's records, narrowed down by age, assembly, dedication and date of dedication.
export default function Kids({ list, records, error, load }) {
  const [filters, setFilters] = useState(START);
  const [withUndated, setWithUndated] = useState(false);
  const set = (id) => (value) => setFilters((f) => ({ ...f, [id]: value }));
  const { under, dedicated, from, to } = filters;

  const { found, undated } = useMemo(() => {
    const items = (list ?? []).flatMap((a) => (records[a.id] ?? [])
      .map((entry, i) => ({ key: entry.id ?? `${a.id}-${i}`, assembly: a, entry })));
    const result = filterKids(items, filters);
    return { found: result.found.sort(byDate), undated: result.undated };
  }, [list, records, filters]);
  const shown = useMemo(() => (withUndated ? [...found, ...undated] : found), [found, undated, withUndated]);

  const loading = !list || list.some((a) => !records[a.id]);
  const backwards = /^\d{4}-/.test(from) && /^\d{4}-/.test(to) && from > to;
  const count = (n) => (under === '' ? `${n} ${n === 1 ? 'person' : 'people'}` : `${n} ${n === 1 ? 'kid' : 'kids'}`);

  function download(save) {
    const group = under === '' ? 'Members' : `Under ${under}`;
    const status = { Yes: 'dedicated', No: 'not dedicated', unknown: 'dedication not answered' }[dedicated];
    const assembly = list.find((a) => String(a.id) === filters.assemblyId)?.name;
    save([group, status, assembly].filter(Boolean).join(' - '),
      shown.map(({ assembly: a, entry }) => ({ data: { ...entry.data, assembly: a.name } })), fileColumns);
  }

  return (
    <div className="admin kids">
      <Header>
        <div className="title">
          <button type="button" className="link" onClick={() => go(-1)}>All assemblies</button>
          <h1>Kids and dedications</h1>
        </div>
        <div className="downloads">
          <button type="button" disabled={loading || !shown.length} onClick={() => download(downloadXlsx)}>Download Excel</button>
          <button type="button" className="link" disabled={loading || !shown.length} onClick={() => download(downloadCsv)}>Download CSV</button>
        </div>
      </Header>
      <main className="wrap">
        <LoadState list={list} error={error} load={load} />
        <div className="panel filters">
          <label className="field">Dedicated?
            <select value={dedicated} onChange={(e) => set('dedicated')(e.target.value)}>
              <option value="Yes">Dedicated</option>
              <option value="No">Not dedicated</option>
              <option value="unknown">Not answered</option>
              <option value="">All</option>
            </select>
          </label>
          <label className="field">Younger than (years)
            <input type="text" inputMode="numeric" value={under} placeholder="Any age" autoComplete="off"
              onChange={(e) => set('under')(e.target.value.replace(/\D/g, '').slice(0, 3))} />
          </label>
          <label className="field">Assembly
            <select value={filters.assemblyId} onChange={(e) => set('assemblyId')(e.target.value)}>
              <option value="">All assemblies</option>
              {(list ?? []).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </label>
          {dedicated === 'Yes' && <>
            <DateField q={FROM} data={filters} onChange={set('from')} label={FROM.label} />
            <DateField q={TO} data={filters} onChange={set('to')} label={TO.label} />
          </>}
          <button type="button" className="quiet" onClick={() => { setFilters(START); setWithUndated(false); }}>Reset filters</button>
        </div>
        {backwards && <p className="msg bad" role="alert">The first date is after the last one, so nobody can match.</p>}
        {undated.length > 0 && (
          <label className="msg tick">
            <input type="checkbox" checked={withUndated} onChange={(e) => setWithUndated(e.target.checked)} />
            <span>Also include {count(undated.length)} marked as dedicated with no dedication date</span>
          </label>
        )}
        <section>
          <h2 className="found" role="status">{loading ? 'Loading records…' : `${count(shown.length)} found`}</h2>
          <Records key={JSON.stringify(filters)} items={shown} showAssembly describe={describe} />
        </section>
      </main>
    </div>
  );
}
