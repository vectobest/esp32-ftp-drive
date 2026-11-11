import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Topbar from './Topbar';

export default function AppLayout() {
  const [drawer, setDrawer] = useState(false);
  const location = useLocation();
  useEffect(() => setDrawer(false), [location.pathname]);

  return (
    <div className="flex h-full bg-white">
      {/* Desktop: fixed sidebar. Tablet/mobile: drawer. */}
      <div className="hidden lg:block"><Sidebar /></div>
      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/30" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 left-0 shadow-xl"><Sidebar onNavigate={() => setDrawer(false)} /></div>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onMenu={() => setDrawer(true)} />
        <main className="min-h-0 flex-1 overflow-y-auto">
          <div key={location.pathname} className="fade-rise-quick">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
