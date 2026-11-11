import { Cloud } from 'lucide-react';
import { useDevice } from '../../context/DeviceContext';
import { formatBytes } from '../../utils/format';

export default function StorageWidget() {
  const { storage, status } = useDevice();
  const pct = storage ? Math.min(storage.usedPercent, 100) : 0;
  const barColor = pct >= 90 ? 'bg-bad' : pct >= 75 ? 'bg-warn' : 'bg-brand';

  return (
    <div className="px-5 py-4">
      <div className="mb-2 flex items-center gap-2 text-[13.5px] text-ink-2">
        <Cloud size={17} strokeWidth={1.8} /> Storage
      </div>
      {storage ? (
        <>
          <div className="h-1 overflow-hidden rounded-full bg-[#dadde1]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className={`h-full rounded-full ${barColor}`} style={{ width: `${Math.max(pct, 0.6)}%` }} />
          </div>
          <p className="mt-2 text-[12.5px] text-ink-2">
            {formatBytes(storage.usedBytes)} of {formatBytes(storage.totalBytes)} used
          </p>
          <p className="mt-0.5 text-[12px] text-muted">
            {pct}% used · {formatBytes(storage.freeBytes)} free
          </p>
        </>
      ) : (
        <p className="text-[12.5px] leading-snug text-muted">
          {status === null ? 'Checking device…' : 'Storage information unavailable'}
        </p>
      )}
    </div>
  );
}
