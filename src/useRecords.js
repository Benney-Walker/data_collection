import { useCallback, useEffect, useState } from 'react';
import { getAssemblies, getDuplicates, getSubmissions } from './api.js';

const EVERY = 10_000;

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Keeps the objects that haven't changed, so a refresh with nothing new gives the page nothing to redraw.
function merge(old, fresh) {
  if (!old || !fresh) return fresh ?? old;
  const next = fresh.map((item, i) => (same(item, old[i]) ? old[i] : item));
  return next.length === old.length && next.every((item, i) => item === old[i]) ? old : next;
}

// The assemblies and every record saved so far, refreshed every few seconds while the page is on screen.
// `duplicates` holds the groups the admin hasn't decided on yet, or null until they load.
// A failed refresh keeps what is already showing. Assemblies whose records haven't loaded yet have none in `records`.
export function useRecords() {
  const [list, setList] = useState(null);
  const [records, setRecords] = useState({});
  const [duplicates, setDuplicates] = useState(null);
  const [error, setError] = useState('');
  const [updated, setUpdated] = useState(null);

  const load = useCallback(async () => {
    try {
      const assemblies = await getAssemblies();
      setList((old) => merge(old, assemblies));
      const [found, ...results] = await Promise.allSettled([getDuplicates(), ...assemblies.map((a) => getSubmissions(a.id))]);
      setDuplicates((old) => merge(old, found.value) ?? null);
      setRecords((old) => {
        const next = Object.fromEntries(assemblies.map((a, i) => [a.id, merge(old[a.id], results[i].value)]));
        const ids = Object.keys(next);
        return ids.length === Object.keys(old).length && ids.every((id) => next[id] === old[id]) ? old : next;
      });
      const failed = [...results, found].find((r) => r.status === 'rejected');
      if (failed) throw failed.reason;
      setError('');
      setUpdated(new Date());
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    let timer;
    let stopped = false;
    async function tick() {
      if (!document.hidden) await load();
      if (!stopped) timer = setTimeout(tick, EVERY);
    }
    tick();
    const onShow = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', onShow);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onShow);
    };
  }, [load]);

  return { list, records, duplicates, error, updated, load };
}
