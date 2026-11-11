import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { EllipsisVertical } from 'lucide-react';

/** Three-dot button that opens a menu of { label, icon, onClick, danger, divider } actions. */
export default function FileContextMenu({ actions, label = 'More actions' }) {
  const [pos, setPos] = useState(null);
  const btn = useRef(null);
  const menu = useRef(null);

  useEffect(() => {
    if (!pos) return undefined;
    const close = (e) => {
      if (menu.current?.contains(e.target) || btn.current?.contains(e.target)) return;
      setPos(null);
    };
    const esc = (e) => e.key === 'Escape' && setPos(null);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    window.addEventListener('resize', () => setPos(null), { once: true });
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [pos]);

  // Flip upward if the menu would run off the bottom of the window.
  useLayoutEffect(() => {
    if (!pos || !menu.current) return;
    const h = menu.current.offsetHeight;
    if (pos.top + h > window.innerHeight - 8 && !pos.flipped) setPos((p) => ({ ...p, top: Math.max(8, p.anchorTop - h - 4), flipped: true }));
  }, [pos]);

  const open = (e) => {
    e.stopPropagation();
    if (pos) return setPos(null);
    const r = btn.current.getBoundingClientRect();
    setPos({ top: r.bottom + 4, anchorTop: r.top, left: Math.min(r.right - 220, window.innerWidth - 228) });
  };

  return (
    <>
      <button ref={btn} onClick={open} onDoubleClick={(e) => e.stopPropagation()} className="rounded-full p-1.5 text-muted hover:bg-hover hover:text-ink" aria-label={label} aria-haspopup="menu">
        <EllipsisVertical size={18} />
      </button>
      {pos && createPortal(
        <div ref={menu} role="menu" className="fixed z-50 w-[220px] rounded-md border border-line bg-white py-1.5 shadow-lg" style={{ top: pos.top, left: Math.max(8, pos.left) }}>
          {actions.filter(Boolean).map((a, i) =>
            a.divider ? (
              <div key={`d${i}`} className="my-1 border-t border-line" />
            ) : (
              <button
                key={a.label}
                role="menuitem"
                onClick={(e) => { e.stopPropagation(); setPos(null); a.onClick(); }}
                className={`flex w-full items-center gap-3 px-3.5 py-[7px] text-left text-[13.5px] hover:bg-side ${a.danger ? 'text-bad' : 'text-ink'}`}
              >
                {a.icon && <a.icon size={16} className={a.danger ? '' : 'text-muted'} />}
                {a.label}
              </button>
            )
          )}
        </div>,
        document.body
      )}
    </>
  );
}
