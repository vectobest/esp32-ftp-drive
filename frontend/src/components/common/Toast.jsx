import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { CircleCheck, CircleX, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const push = useCallback((type, message) => {
    const id = ++idRef.current;
    setToasts((t) => [...t.slice(-3), { id, type, message }]);
    setTimeout(() => dismiss(id), type === 'error' ? 7000 : 3500);
  }, [dismiss]);

  const api = useRef({
    success: (m) => push('success', m),
    error: (m) => push('error', m),
    info: (m) => push('info', m),
  });
  api.current.success = (m) => push('success', m);
  api.current.error = (m) => push('error', m);
  api.current.info = (m) => push('info', m);

  return (
    <ToastContext.Provider value={api.current}>
      {children}
      <div className="fixed bottom-4 left-1/2 z-[70] flex w-[min(92vw,420px)] -translate-x-1/2 flex-col gap-2" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="fade-rise-quick flex items-start gap-2.5 rounded-2xl bg-ink px-4 py-3 text-[13px] text-white shadow-lg">
            {t.type === 'success' && <CircleCheck size={16} className="mt-px shrink-0 text-[#81c995]" />}
            {t.type === 'error' && <CircleX size={16} className="mt-px shrink-0 text-[#f28b82]" />}
            {t.type === 'info' && <Info size={16} className="mt-px shrink-0 text-[#8ab4f8]" />}
            <span className="flex-1 leading-snug">{t.message}</span>
            <button onClick={() => dismiss(t.id)} className="text-white/60 hover:text-white" aria-label="Dismiss"><X size={15} /></button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
