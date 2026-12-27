import { useCallback, useEffect, useState } from 'react';
import { getAssemblies } from './api.js';

const SAVED = 'assemblies';

// The list from the last visit shows straight away, then the fresh one replaces it.
function readSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED));
    return Array.isArray(saved) && saved.length ? saved : null;
  } catch {
    return null;
  }
}

export function useAssemblies() {
  const [list, setList] = useState(readSaved);
  const [error, setError] = useState('');
  const load = useCallback(() => getAssemblies().then(
    (assemblies) => {
      setList(assemblies);
      setError('');
      try { localStorage.setItem(SAVED, JSON.stringify(assemblies)); } catch { /* storage is blocked: load it afresh each time */ }
    },
    (e) => setError(e.message),
  ), []);
  useEffect(() => { load(); }, [load]);
  return { list, error, load };
}
