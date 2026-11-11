import { useState } from 'react';
import { ChevronDown, ChevronUp, X, CircleCheck, CircleX, LoaderCircle, Ban } from 'lucide-react';
import { useUpload } from '../../hooks/useUpload';
import FileIcon from './FileIcon';
import { formatBytes } from '../../utils/format';

const kindFromName = (n) => {
  const e = n.split('.').pop().toLowerCase();
  if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(e)) return 'image';
  if (e === 'pdf') return 'pdf';
  if (['csv', 'xlsx', 'xls'].includes(e)) return 'spreadsheet';
  if (['mp4', 'mov', 'mkv', 'webm'].includes(e)) return 'video';
  if (['zip', 'rar', '7z', 'gz'].includes(e)) return 'archive';
  return 'file';
};

function Line({ u, onCancel }) {
  const active = u.phase === 'sending' || u.phase === 'writing' || u.phase === 'queued';
  let detail;
  if (u.phase === 'queued') detail = 'Waiting…';
  else if (u.phase === 'sending') detail = `Sending ${Math.round(u.progress * 100)}% of ${formatBytes(u.size)}`;
  else if (u.phase === 'writing') detail = 'Writing to SD card…';
  else if (u.phase === 'done') detail = u.finalName && u.finalName !== u.name ? `Saved as ${u.finalName}` : `${formatBytes(u.size)} · saved`;
  else if (u.phase === 'cancelled') detail = 'Cancelled';
  else detail = u.error || 'Failed';

  return (
    <li className="flex items-center gap-3 px-4 py-2.5">
      <FileIcon kind={kindFromName(u.name)} size={18} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px]" title={u.name}>{u.name}</p>
        <p className={`truncate text-[11.5px] ${u.phase === 'failed' ? 'text-bad' : 'text-muted'}`} title={detail}>{detail}</p>
        {u.phase === 'sending' && (
          <div className="mt-1 h-[3px] overflow-hidden rounded bg-line">
            <div className="h-full bg-brand transition-[width]" style={{ width: `${u.progress * 100}%` }} />
          </div>
        )}
        {u.phase === 'writing' && <div className="mt-1 h-[3px] overflow-hidden rounded bg-line"><div className="h-full w-1/3 animate-pulse bg-brand" /></div>}
      </div>
      {u.phase === 'done' && <CircleCheck size={18} className="text-ok" />}
      {u.phase === 'failed' && <CircleX size={18} className="text-bad" />}
      {u.phase === 'cancelled' && <Ban size={16} className="text-muted" />}
      {active && (
        <>
          {u.phase !== 'queued' && <LoaderCircle size={16} className="animate-spin text-muted" />}
          <button onClick={() => onCancel(u.id)} className="rounded-full p-1 text-muted hover:bg-hover" aria-label={`Cancel ${u.name}`}><X size={15} /></button>
        </>
      )}
    </li>
  );
}

export default function UploadProgress() {
  const { uploads, cancel, clearFinished } = useUpload();
  const [collapsed, setCollapsed] = useState(false);
  if (!uploads.length) return null;
  const active = uploads.filter((u) => ['queued', 'sending', 'writing'].includes(u.phase)).length;
  const failed = uploads.filter((u) => u.phase === 'failed').length;
  const title = active ? `Uploading ${active} item${active > 1 ? 's' : ''}` : failed ? `${failed} upload${failed > 1 ? 's' : ''} failed` : `${uploads.length} upload${uploads.length > 1 ? 's' : ''} complete`;

  return (
    <div className="fade-rise-quick fixed right-4 bottom-4 z-40 w-[min(92vw,360px)] overflow-hidden rounded-2xl border border-line bg-white shadow-[0_24px_60px_-20px_rgba(15,23,42,.35)]">
      <div className="flex items-center gap-2 bg-ink px-4 py-3 text-white">
        <p className="flex-1 text-[13.5px] font-medium">{title}</p>
        <button onClick={() => setCollapsed((c) => !c)} className="rounded-full p-1 hover:bg-white/10" aria-label={collapsed ? 'Expand' : 'Collapse'}>
          {collapsed ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
        </button>
        {!active && <button onClick={clearFinished} className="rounded-full p-1 hover:bg-white/10" aria-label="Close"><X size={17} /></button>}
      </div>
      {!collapsed && (
        <ul className="max-h-72 divide-y divide-line-2 overflow-y-auto">
          {uploads.slice().reverse().map((u) => <Line key={u.id} u={u} onCancel={cancel} />)}
        </ul>
      )}
    </div>
  );
}
