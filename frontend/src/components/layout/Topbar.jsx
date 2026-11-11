import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Menu, LogOut, Settings, Cpu } from 'lucide-react';
import SearchInput from '../common/SearchInput';
import DeviceStatus from './DeviceStatus';
import { useAuth } from '../../context/AuthContext';

const PALETTE = ['#1a66d6', '#188038', '#b06000', '#a142f4', '#c5221f', '#00796b', '#5f6368'];
export function avatarColor(name = '') {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}
const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0].toUpperCase()).join('') || '?';

function UserMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  if (!user) return null;
  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full text-[13px] font-semibold text-white ring-offset-2 hover:ring-4 hover:ring-hover"
        style={{ background: avatarColor(user.name) }}
        aria-label="Account menu"
      >
        {user.avatarUrl
          ? <img src={user.avatarUrl} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
          : initials(user.name)}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-64 rounded-lg border border-line bg-white py-2 shadow-lg">
          <div className="px-4 pt-1 pb-3">
            <p className="truncate text-[14px] font-medium">{user.name}</p>
            <p className="truncate text-[12.5px] text-muted">{user.email}</p>
            <p className="mt-1 text-[11.5px] font-medium tracking-wide text-muted uppercase">
              {[user.role === 'admin' && 'Admin', user.google ? 'Google account' : 'Email account'].filter(Boolean).join(' · ')}
            </p>
          </div>
          <div className="border-t border-line pt-1">
            <Link to="/settings" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2 text-[13.5px] hover:bg-side">
              <Settings size={16} className="text-muted" /> Account settings
            </Link>
            <Link to="/device" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2 text-[13.5px] hover:bg-side">
              <Cpu size={16} className="text-muted" /> Device
            </Link>
            <button onClick={logout} className="flex w-full items-center gap-3 px-4 py-2 text-left text-[13.5px] hover:bg-side">
              <LogOut size={16} className="text-muted" /> Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Topbar({ onMenu }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const onSearchPage = location.pathname === '/search';
  const [q, setQ] = useState(onSearchPage ? params.get('q') || '' : '');

  useEffect(() => { if (!onSearchPage) setQ(''); }, [onSearchPage]);

  // Results update as you type (debounced); the search page reads ?q=.
  useEffect(() => {
    const t = setTimeout(() => {
      const trimmed = q.trim();
      if (trimmed && (trimmed !== params.get('q') || !onSearchPage)) navigate(`/search?q=${encodeURIComponent(trimmed)}`, { replace: onSearchPage });
      if (!trimmed && onSearchPage) navigate('/drive');
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <header className="flex h-16 shrink-0 items-center gap-3 px-3 md:px-5">
      <button onClick={onMenu} className="rounded-full p-2 text-ink-2 hover:bg-hover lg:hidden" aria-label="Open menu">
        <Menu size={20} />
      </button>
      <SearchInput value={q} onChange={setQ} className="max-w-[720px] flex-1" onSubmit={(v) => v.trim() && navigate(`/search?q=${encodeURIComponent(v.trim())}`)} />
      <div className="ml-auto flex items-center gap-2 md:gap-3">
        <DeviceStatus />
        <UserMenu />
      </div>
    </header>
  );
}
