import { NavLink } from 'react-router-dom';
import { HardDrive, Clock, Upload, Star, Trash2, Server, Cpu } from 'lucide-react';
import StorageWidget from './StorageWidget';

const NAV = [
  { to: '/drive', label: 'My Drive', icon: HardDrive },
  { to: '/recent', label: 'Recent', icon: Clock },
  { to: '/uploads', label: 'Uploads', icon: Upload },
  { to: '/starred', label: 'Starred', icon: Star },
  { to: '/trash', label: 'Trash', icon: Trash2 },
];

function Item({ to, label, icon: Icon, onNavigate }) {
  return (
    <NavLink
      to={to}
      onClick={onNavigate}
      className={({ isActive }) =>
        `pill-hover flex h-10 items-center gap-3.5 rounded-full px-4 text-[14px] font-medium ${
          isActive ? 'bg-ink text-white' : 'text-ink-2 hover:bg-hover'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon size={18} strokeWidth={isActive ? 2.2 : 1.8} />
          {label}
        </>
      )}
    </NavLink>
  );
}

export default function Sidebar({ onNavigate }) {
  return (
    <aside className="flex h-full w-[264px] flex-col border-r border-line bg-side">
      <div className="flex items-center gap-3 px-5 pt-5 pb-6">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink text-white">
          <Server size={17} strokeWidth={2} />
        </div>
        <div className="min-w-0">
          <p className="truncate font-display text-[25px] leading-none tracking-[-0.6px]">ESP32 FTP Drive</p>
          <p className="mt-1 truncate text-[12px] text-faint">FTP Server (ESP32-S3)</p>
        </div>
      </div>

      <nav className="flex flex-col gap-0.5 px-3" aria-label="Main">
        {NAV.map((n) => <Item key={n.to} {...n} onNavigate={onNavigate} />)}
      </nav>

      <div className="mx-5 my-3 border-t border-line" />
      <nav className="px-3" aria-label="Device">
        <Item to="/device" label="Device" icon={Cpu} onNavigate={onNavigate} />
      </nav>

      <div className="mt-auto border-t border-line">
        <StorageWidget />
      </div>
    </aside>
  );
}
