import { useCallback, useEffect, useState } from 'react';
import { getAssemblies } from './api.js';

export function useAssemblies() {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => getAssemblies().then(
    (assemblies) => { setList(assemblies); setError(''); },
    (e) => setError(e.message),
  ), []);
  useEffect(() => { load(); }, [load]);
  return { list, error, load };
}
