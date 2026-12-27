import { useCallback, useEffect, useState } from 'react';
import { getAssemblies, getSubmissions } from './api.js';

const EVERY = 10_000;

// The assemblies and every record saved so far, refreshed every few seconds while the page is on screen.
// A failed refresh keeps what is already showing. Assemblies whose records haven't loaded yet have none in `records`.
export function useRecords() {
  const [list, setList] = useState(null);
  const [records, setRecords] = useState({});
  const [error, setError] = useState('');
  const [updated, setUpdated] = useState(null);

  const load = useCallback(async () => {
    try {
      const assemblies = await getAssemblies();
      setList(assemblies);
      const results = await Promise.allSettled(assemblies.map((a) => getSubmissions(a.id)));
      setRecords((old) => Object.fromEntries(assemblies.map((a, i) => [a.id, results[i].value ?? old[a.id]])));
      const failed = results.find((r) => r.status === 'rejected');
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

  return { list, records, error, updated, load };
}
