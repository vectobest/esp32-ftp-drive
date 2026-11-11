import { useCallback, useEffect, useState } from 'react';

/** Load a list from the API, reload when any dependency (e.g. actions.version) changes. */
export function useRemoteList(loader, deps = []) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try { setData(await loader()); }
    catch (e) { setError(e); }
    finally { setLoading(false); }
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);
  return { data, error, loading, reload: load, setData };
}
