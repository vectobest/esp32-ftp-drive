import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Wifi, WifiOff, RefreshCw } from 'lucide-react';
import { useDevice } from '../../context/DeviceContext';
import { formatUptime, formatDateTime } from '../../utils/format';

function Row({ label, value, tone }) {
  return (
    <div className="flex justify-between gap-6 py-1 text-[12.5px]">
      <span className="text-muted">{label}</span>
      <span className={`text-right font-medium ${tone === 'ok' ? 'text-ok' : tone === 'bad' ? 'text-bad' : 'text-ink'}`}>{value}</span>
    </div>
  );
}

export default function DeviceStatus() {
  const { status, connected, checking, refreshAll } = useDevice();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const pending = status === null;
  const label = pending ? 'Checking…' : connected ? 'ESP32 connected' : 'ESP32 offline';
  const sdOk = status?.sd?.ready;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className={`flex h-9 items-center gap-2 rounded-full border px-3 text-[13px] font-medium ${
          pending ? 'border-line text-muted' : connected ? 'border-[#cde8d5] bg-[#effaf2] text-ok' : 'border-[#f3cfcd] bg-[#fdf1f0] text-bad'
        }`}
        aria-label={`Device status: ${label}`}
      >
        {connected ? <Wifi size={16} strokeWidth={2.2} /> : <WifiOff size={16} strokeWidth={2.2} />}
        <span className="hidden md:inline">{label}</span>
        {connected && status?.wifi?.ip && <span className="hidden font-normal text-ok/80 lg:inline">· {status.wifi.ip}</span>}
      </button>

      {open && (
        <div className="absolute right-0 z-40 mt-2 w-72 rounded-lg border border-line bg-white p-4 shadow-lg">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[13.5px] font-medium">{status?.label || 'ESP32-S3 NAS'}</p>
            <button onClick={refreshAll} className="rounded-full p-1 text-muted hover:bg-hover" aria-label="Recheck device">
              <RefreshCw size={14} className={checking ? 'animate-spin' : ''} />
            </button>
          </div>
          <Row label="Connection" value={connected ? 'Connected' : 'Disconnected'} tone={connected ? 'ok' : 'bad'} />
          {connected ? (
            <>
              <Row label="SD card" value={sdOk ? `Ready (${status.sd.cardType})` : 'Not mounted'} tone={sdOk ? 'ok' : 'bad'} />
              <Row label="Wi-Fi" value={`${status.wifi?.ssid || '—'} (${status.wifi?.rssi} dBm)`} />
              <Row label="Device IP" value={status.wifi?.ip} />
              <Row label="Uptime" value={formatUptime(status.uptimeSeconds)} />
              <Row label="FTP" value={status.ftp?.running ? status.ftp.state : 'stopped'} />
              {!status.timeSynced && <p className="mt-2 text-[12px] text-warn">Clock not synced: new files may show unknown dates.</p>}
            </>
          ) : (
            <>
              <Row label="Address" value={status?.host ? `${status.host}:${status.httpPort}` : 'not configured'} />
              <Row label="Last seen" value={status?.lastSeenAt ? formatDateTime(status.lastSeenAt) : 'Never'} />
              <p className="mt-2 font-mono text-[11.5px] leading-snug break-words text-muted">{status?.error}</p>
            </>
          )}
          <Link to="/device" onClick={() => setOpen(false)} className="mt-3 block text-[12.5px] font-medium text-brand hover:underline">
            Device details
          </Link>
        </div>
      )}
    </div>
  );
}
