import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { fileService } from '../services/fileService';
import { useDevice } from './DeviceContext';
import { useAuth } from './AuthContext';

const FileContext = createContext(null);

export function sortItems(items, { key, dir }) {
  const m = dir === 'asc' ? 1 : -1;
  return [...items].sort((a, b) => {
    if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1; // folders first, like Drive
    let r = 0;
    if (key === 'size') r = (a.size ?? -1) - (b.size ?? -1);
    else if (key === 'modified') {
      const ta = a.modifiedAt ? Date.parse(a.modifiedAt) : -Infinity;
      const tb = b.modifiedAt ? Date.parse(b.modifiedAt) : -Infinity;
      r = ta === tb ? 0 : ta < tb ? -1 : 1;
    }
    if (r === 0) r = a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
    return r * m;
  });
}

export function FileProvider({ children }) {
  const { user } = useAuth();
  const { refreshStorage } = useDevice();
  const [currentPath, setCurrentPath] = useState('/');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState(() => new Set());
  const [sort, setSort] = useState({ key: 'name', dir: 'asc' });
  const [limits, setLimits] = useState(null);
  const reqId = useRef(0);

  const load = useCallback(async (path) => {
    const id = ++reqId.current;
    setLoading(true);
    setError(null);
    try {
      const data = await fileService.list(path);
      if (id !== reqId.current) return;
      setItems(data.items);
      setSelected((s) => new Set([...s].filter((p) => data.items.some((i) => i.path === p))));
    } catch (err) {
      if (id !== reqId.current) return;
      setItems([]);
      setError(err);
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, []);

  const openFolder = useCallback((path) => {
    setSelected(new Set());
    setCurrentPath(path || '/');
  }, []);

  useEffect(() => { if (user) load(currentPath); }, [user, currentPath, load]);
  useEffect(() => { if (user) fileService.limits().then(setLimits).catch(() => {}); }, [user]);

  /** Call after any successful write: reloads the listing and the storage numbers. */
  const invalidate = useCallback(async () => {
    await Promise.all([load(currentPath), refreshStorage()]);
  }, [load, currentPath, refreshStorage]);

  const patchItem = useCallback((path, patch) => {
    setItems((list) => list.map((i) => (i.path === path ? { ...i, ...patch } : i)));
  }, []);

  const toggleSelect = useCallback((path, additive = true) => {
    setSelected((s) => {
      const n = new Set(additive ? s : []);
      if (s.has(path) && additive) n.delete(path); else n.add(path);
      return n;
    });
  }, []);

  const sorted = useMemo(() => sortItems(items, sort), [items, sort]);
  const selectAll = useCallback((on) => setSelected(on ? new Set(items.map((i) => i.path)) : new Set()), [items]);
  const clearSelection = useCallback(() => setSelected(new Set()), []);
  const selectedItems = useMemo(() => items.filter((i) => selected.has(i.path)), [items, selected]);

  const value = {
    currentPath, openFolder, items: sorted, loading, error, refresh: () => load(currentPath), invalidate, patchItem,
    selected, selectedItems, toggleSelect, selectAll, clearSelection, setSelected, sort, setSort, limits,
  };
  return <FileContext.Provider value={value}>{children}</FileContext.Provider>;
}

export const useFileContext = () => useContext(FileContext);
