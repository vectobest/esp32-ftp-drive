import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useDevice } from '../context/DeviceContext';
import { authService } from '../services/authService';
import { deviceService } from '../services/deviceService';
import { useToast } from '../components/common/Toast';
import Button from '../components/common/Button';
import PageHeader from './PageHeader';

const input = 'h-11 w-full rounded-full border border-line px-5 text-[14px] outline-none focus:border-ink/60 disabled:bg-side disabled:text-muted';

function Card({ title, hint, children }) {
  return (
    <section className="grid gap-4 border-b border-line py-6 md:grid-cols-[240px_1fr]">
      <div>
        <h2 className="text-[14.5px] font-medium">{title}</h2>
        {hint && <p className="mt-1 text-[12.5px] leading-snug text-muted">{hint}</p>}
      </div>
      <div className="max-w-md">{children}</div>
    </section>
  );
}
const Label = ({ children, ...p }) => <label className="mb-1 block text-[12.5px] text-ink-2" {...p}>{children}</label>;

export default function Settings() {
  const { user, setUser, replaceToken } = useAuth();
  const { refreshAll } = useDevice();
  const toast = useToast();
  const [name, setName] = useState(user.name);
  const [pw, setPw] = useState({ current: '', next: '' });
  const [cfg, setCfg] = useState(null);
  const [busy, setBusy] = useState('');

  useEffect(() => { deviceService.config().then(setCfg).catch(() => {}); }, []);
  const isAdmin = user.role === 'admin';

  const run = (key, fn) => async (e) => {
    e.preventDefault();
    setBusy(key);
    try { await fn(); } catch (err) { toast.error(err.message); } finally { setBusy(''); }
  };

  return (
    <div className="px-3 pb-20 md:px-6">
      <PageHeader title="Settings" />
      <div className="px-2">
        <Card title="Profile" hint="Your name is shown in the account menu and on items you delete.">
          <form onSubmit={run('name', async () => { setUser(await authService.updateProfile(name)); toast.success('Profile updated'); })} className="space-y-3">
            <div><Label htmlFor="name">Name</Label><input id="name" className={input} value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div><Label>Email</Label><input className={input} value={user.email} disabled /></div>
            <Button type="submit" variant="primary" loading={busy === 'name'}>Save</Button>
          </form>
        </Card>

        <Card
          title="Password"
          hint={user.hasPassword
            ? 'Used to log in with your email. Changing it signs out your other sessions.'
            : 'You log in with Google. Set a password to also log in with your email.'}
        >
          <form
            onSubmit={run('pw', async () => {
              const r = await authService.changePassword(pw.current, pw.next);
              replaceToken(r.token);
              setUser(r.user);
              setPw({ current: '', next: '' });
              toast.success(user.hasPassword ? 'Password changed' : 'Password set');
            })}
            className="space-y-3"
          >
            {user.hasPassword && (
              <div><Label htmlFor="cur">Current password</Label><input id="cur" type="password" autoComplete="current-password" className={input} value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></div>
            )}
            <div><Label htmlFor="new">New password</Label><input id="new" type="password" autoComplete="new-password" minLength={8} placeholder="At least 8 characters" className={input} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></div>
            <Button type="submit" variant="primary" loading={busy === 'pw'} disabled={(user.hasPassword && !pw.current) || pw.next.length < 8}>
              {user.hasPassword ? 'Change password' : 'Set password'}
            </Button>
          </form>
        </Card>

        <Card
          title="ESP32 device"
          hint={isAdmin ? 'Where the backend finds the board on your LAN. FTP credentials and the API key stay in backend/.env.' : 'Only an admin can change these.'}
        >
          {cfg ? (
            <form
              onSubmit={run('cfg', async () => {
                const r = await deviceService.updateConfig({ label: cfg.label, host: cfg.host, httpPort: Number(cfg.httpPort), ftpPort: Number(cfg.ftpPort) });
                setCfg(r.data);
                toast.success('Device settings saved');
                refreshAll();
              })}
              className="space-y-3"
            >
              <div><Label htmlFor="label">Name</Label><input id="label" className={input} disabled={!isAdmin} value={cfg.label || ''} onChange={(e) => setCfg({ ...cfg, label: e.target.value })} /></div>
              <div><Label htmlFor="host">IP address or hostname</Label><input id="host" className={input} disabled={!isAdmin} value={cfg.host || ''} placeholder="192.168.1.50" onChange={(e) => setCfg({ ...cfg, host: e.target.value.trim() })} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label htmlFor="hp">HTTP port</Label><input id="hp" type="number" className={input} disabled={!isAdmin} value={cfg.httpPort} onChange={(e) => setCfg({ ...cfg, httpPort: e.target.value })} /></div>
                <div><Label htmlFor="fp">FTP port</Label><input id="fp" type="number" className={input} disabled={!isAdmin} value={cfg.ftpPort} onChange={(e) => setCfg({ ...cfg, ftpPort: e.target.value })} /></div>
              </div>
              {isAdmin && <Button type="submit" variant="primary" loading={busy === 'cfg'}>Save device settings</Button>}
            </form>
          ) : <p className="text-[13px] text-muted">Loading…</p>}
        </Card>
      </div>
    </div>
  );
}
