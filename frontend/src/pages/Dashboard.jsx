import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useDevice } from '../context/DeviceContext';
import { deviceService } from '../services/deviceService';
import PageHeader from './PageHeader';
import Button from '../components/common/Button';
import { formatBytes, formatDateTime, formatUptime } from '../utils/format';

function Section({ title, children }) {
  return (
    <section className="rounded-lg border border-line">
      <h2 className="border-b border-line px-4 py-2.5 text-[13.5px] font-medium">{title}</h2>
      <dl className="divide-y divide-line-2 px-4">{children}</dl>
    </section>
  );
}
function Row({ k, v, tone }) {
  return (
    <div className="flex justify-between gap-4 py-2 text-[13px]">
      <dt className="text-muted">{k}</dt>
      <dd className={`text-right font-medium break-all ${tone === 'ok' ? 'text-ok' : tone === 'bad' ? 'text-bad' : ''}`}>{v ?? '—'}</dd>
    </div>
  );
}

export default function Dashboard() {
  const { status, connected, storage, storageError, checking, refreshAll } = useDevice();
  const [info, setInfo] = useState(null);
  const [infoError, setInfoError] = useState(null);

  useEffect(() => {
    if (!connected) { setInfo(null); return; }
    deviceService.info().then((d) => { setInfo(d); setInfoError(null); }).catch((e) => setInfoError(e.message));
  }, [connected]);

  const pct = storage ? Math.min(storage.usedPercent, 100) : 0;

  return (
    <div className="px-3 pb-20 md:px-6">
      <PageHeader title="Device"><Button variant="ghost" icon={RefreshCw} onClick={refreshAll} loading={checking}>Recheck</Button></PageHeader>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <Section title="Connection">
          <Row k="Status" v={status === null ? 'Checking…' : connected ? 'Connected' : 'Disconnected'} tone={connected ? 'ok' : 'bad'} />
          <Row k="Address" v={status?.host ? `${status.host} (HTTP ${status.httpPort})` : 'Not configured'} />
          {connected ? (
            <>
              <Row k="Wi-Fi network" v={status.wifi?.ssid} />
              <Row k="Device IP" v={status.wifi?.ip} />
              <Row k="Signal" v={status.wifi?.rssi != null ? `${status.wifi.rssi} dBm` : null} />
              <Row k="MAC" v={status.wifi?.mac} />
              <Row k="Uptime" v={formatUptime(status.uptimeSeconds)} />
              <Row k="Wi-Fi reconnects" v={status.wifi?.reconnects} />
              <Row k="Clock synced (NTP)" v={status.timeSynced ? 'Yes' : 'No'} tone={status.timeSynced ? 'ok' : 'bad'} />
            </>
          ) : (
            <>
              <Row k="Last seen" v={status?.lastSeenAt ? formatDateTime(status.lastSeenAt) : 'Never'} />
              <Row k="Error" v={status?.error} tone="bad" />
            </>
          )}
          <Row k="Last checked" v={status?.checkedAt ? formatDateTime(status.checkedAt) : null} />
        </Section>

        <Section title="Storage (microSD)">
          {storage ? (
            <>
              <div className="py-3">
                <div className="h-2 overflow-hidden rounded-full bg-line">
                  <div className={`h-full ${pct >= 90 ? 'bg-bad' : 'bg-brand'}`} style={{ width: `${Math.max(pct, 0.5)}%` }} />
                </div>
                <p className="mt-2 text-[13px]">{pct}% used</p>
              </div>
              <Row k="Total" v={formatBytes(storage.totalBytes, 2)} />
              <Row k="Used" v={formatBytes(storage.usedBytes, 2)} />
              <Row k="Free" v={formatBytes(storage.freeBytes, 2)} />
              <Row k="Card" v={`${storage.cardType} · ${formatBytes(storage.cardSizeBytes)} raw`} />
              <Row k="File system" v={storage.fileSystem} />
              <Row k="SD remounts" v={status?.sd?.remounts} />
            </>
          ) : (
            <p className="py-4 text-[13px] text-muted">Storage information unavailable. {storageError}</p>
          )}
        </Section>

        <Section title="FTP service">
          {connected ? (
            <>
              <Row k="Running" v={status.ftp?.running ? 'Yes' : 'No'} tone={status.ftp?.running ? 'ok' : 'bad'} />
              <Row k="Control port" v={status.ftp?.port} />
              <Row k="Passive data port" v={status.ftp?.passivePort} />
              <Row k="State" v={status.ftp?.state} />
              <Row k="Operations queued in backend" v={status.ftpQueue} />
            </>
          ) : <p className="py-4 text-[13px] text-muted">Unavailable while the device is offline.</p>}
        </Section>

        <Section title="Hardware">
          {info ? (
            <>
              <Row k="Chip" v={`${info.chipModel} rev ${info.chipRevision} · ${info.cpuCores} cores @ ${info.cpuFreqMHz} MHz`} />
              <Row k="Flash" v={formatBytes(info.flashSizeBytes)} />
              <Row k="PSRAM" v={`${formatBytes(info.psramSizeBytes)} (${formatBytes(info.freePsramBytes)} free)`} />
              <Row k="Free heap" v={formatBytes(status?.freeHeap)} />
              <Row k="Firmware" v={info.firmwareVersion} />
              <Row k="SDK" v={info.sdkVersion} />
              <Row k="SD pins" v={`CS ${info.sdPins.cs} · MOSI ${info.sdPins.mosi} · SCK ${info.sdPins.sck} · MISO ${info.sdPins.miso}`} />
            </>
          ) : <p className="py-4 text-[13px] text-muted">{infoError || (connected ? 'Loading…' : 'Unavailable while the device is offline.')}</p>}
        </Section>
      </div>
    </div>
  );
}
