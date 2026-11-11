import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { deviceService } from '../services/deviceService';
import { useAuth } from './AuthContext';

const DeviceContext = createContext(null);
const STATUS_EVERY = 10000;
const STORAGE_EVERY = 60000;

export function DeviceProvider({ children }) {
  const { user } = useAuth();
  const [status, setStatus] = useState(null);       // last answer from /device/status
  const [storage, setStorage] = useState(null);     // null when unknown or device offline
  const [storageError, setStorageError] = useState(null);
  const [checking, setChecking] = useState(false);
  const lastStorageAt = useRef(0);

  const refreshStorage = useCallback(async () => {
    try {
      const s = await deviceService.storage();
      setStorage(s);
      setStorageError(null);
      lastStorageAt.current = Date.now();
    } catch (err) {
      // Never keep showing old numbers as if they were live.
      setStorage(null);
      setStorageError(err.message);
    }
  }, []);

  const refreshStatus = useCallback(async () => {
    setChecking(true);
    try {
      const s = await deviceService.status();
      setStatus(s);
      if (!s.connected) { setStorage(null); setStorageError('Device offline'); }
      else if (Date.now() - lastStorageAt.current > STORAGE_EVERY) await refreshStorage();
      return s;
    } catch (err) {
      setStatus({ connected: false, error: err.message, backendDown: !err.status });
      setStorage(null);
      setStorageError(err.message);
      return null;
    } finally {
      setChecking(false);
    }
  }, [refreshStorage]);

  const refreshAll = useCallback(async () => {
    lastStorageAt.current = 0;
    await refreshStatus();
  }, [refreshStatus]);

  // Poll only while signed in and the tab is visible.
  useEffect(() => {
    if (!user) return undefined;
    let timer;
    const tick = () => {
      if (document.visibilityState === 'visible') refreshStatus();
      timer = setTimeout(tick, STATUS_EVERY);
    };
    tick();
    const onVisible = () => { if (document.visibilityState === 'visible') refreshStatus(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [user, refreshStatus]);

  const connected = !!status?.connected;
  return (
    <DeviceContext.Provider value={{ status, connected, storage, storageError, checking, refreshStatus, refreshStorage, refreshAll }}>
      {children}
    </DeviceContext.Provider>
  );
}

export const useDevice = () => useContext(DeviceContext);
