import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { fileService } from '../services/fileService';
import { useFileContext } from '../context/FileContext';
import { useDevice } from '../context/DeviceContext';
import { useToast } from '../components/common/Toast';
import { formatBytes } from '../utils/format';

const UploadContext = createContext(null);

/*
  Upload queue shared across pages. Files go one at a time because the ESP32 accepts a
  single FTP session; each item goes through:
    sending  (browser -> Node, real byte progress)
    writing  (Node -> ESP32 over FTP; we wait for the device to confirm)
    done | failed | cancelled
*/
export function UploadProvider({ children }) {
  const { limits, currentPath, invalidate } = useFileContext();
  const { refreshStorage } = useDevice();
  const toast = useToast();
  const [uploads, setUploads] = useState([]);
  const running = useRef(false);
  const queue = useRef([]);
  const jobs = useRef(new Map());
  const pathRef = useRef(currentPath);
  pathRef.current = currentPath;
  const invalidateRef = useRef(invalidate);
  invalidateRef.current = invalidate;

  const update = (id, patch) => setUploads((u) => u.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  const pump = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    let ok = 0;
    let failed = 0;
    while (queue.current.length) {
      const job = queue.current.shift();
      if (job.controller.signal.aborted) continue;
      update(job.id, { phase: 'sending', progress: 0 });
      try {
        const res = await fileService.uploadFile(job.file, job.destination, {
          signal: job.controller.signal,
          onProgress: (p) => update(job.id, p >= 1 ? { progress: 1, phase: 'writing' } : { progress: p }),
        });
        const r = res.data?.results?.[0];
        update(job.id, { phase: 'done', progress: 1, finalName: r?.name });
        ok++;
        if (job.destination === pathRef.current) invalidateRef.current();
      } catch (err) {
        if (job.controller.signal.aborted) update(job.id, { phase: 'cancelled' });
        else {
          const msg = err.data?.results?.[0]?.error || err.message;
          update(job.id, { phase: 'failed', error: msg });
          failed++;
        }
      }
    }
    running.current = false;
    refreshStorage();
    if (failed) toast.error(`${failed} upload${failed > 1 ? 's' : ''} failed${ok ? `, ${ok} succeeded` : ''}`);
    else if (ok) toast.success(`${ok} file${ok > 1 ? 's' : ''} saved to the SD card`);
  }, [refreshStorage, toast]);

  const addFiles = useCallback((fileList, destination) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const max = limits?.maxUploadBytes;
    const blocked = limits?.blockedExtensions || [];
    const pending = [];
    for (const file of files) {
      const ext = file.name.split('.').pop()?.toLowerCase();
      let error = null;
      if (max && file.size > max) error = `Larger than the ${formatBytes(max)} limit`;
      else if (blocked.includes(ext)) error = `.${ext} files are not allowed`;
      const job = { id: crypto.randomUUID(), name: file.name, size: file.size, destination, file, controller: new AbortController() };
      setUploads((u) => [...u, { id: job.id, name: job.name, size: job.size, destination, phase: error ? 'failed' : 'queued', progress: 0, error }]);
      if (!error) { pending.push(job); jobs.current.set(job.id, job); }
    }
    if (pending.length < files.length) toast.error(`${files.length - pending.length} file(s) skipped (size or type)`);
    queue.current.push(...pending);
    pump();
  }, [limits, pump, toast]);

  const cancel = useCallback((id) => {
    const job = jobs.current.get(id);
    if (!job) return;
    // Queued: just skipped. In flight: the request is aborted and the backend removes the .part file.
    job.controller.abort();
    update(id, { phase: 'cancelled' });
  }, []);

  const clearFinished = useCallback(() => setUploads((u) => u.filter((x) => ['queued', 'sending', 'writing'].includes(x.phase))), []);

  return <UploadContext.Provider value={{ uploads, addFiles, cancel, clearFinished }}>{children}</UploadContext.Provider>;
}

export const useUpload = () => useContext(UploadContext);
