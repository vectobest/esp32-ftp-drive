import { useEffect } from 'react';
import { X } from 'lucide-react';

export default function Modal({ open, title, onClose, children, footer, width = 'max-w-md' }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`fade-rise-quick w-full ${width} rounded-2xl bg-white shadow-[0_24px_60px_-20px_rgba(15,23,42,.35)]`}>
        <div className="flex items-center justify-between px-6 pt-5 pb-3">
          <h2 className="font-display text-[26px] leading-none tracking-[-0.5px]">{title}</h2>
          <button onClick={onClose} className="-mr-1 rounded-full p-1.5 text-muted hover:bg-hover" aria-label="Close"><X size={18} /></button>
        </div>
        <div className="px-6 pb-2">{children}</div>
        {footer && <div className="flex justify-end gap-2 px-6 pt-4 pb-5">{footer}</div>}
      </div>
    </div>
  );
}
