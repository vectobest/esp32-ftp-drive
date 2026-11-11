import { useEffect, useState } from 'react';
import { X, Download, Info } from 'lucide-react';
import { fileService } from '../../services/fileService';
import { formatBytes, parseCsv } from '../../utils/format';
import FileDetails from './FileDetails';
import FileIcon from './FileIcon';
import Loader from '../common/Loader';
import Button from '../common/Button';

const TEXT_KINDS = ['text', 'code'];
const STREAM_MEDIA_MAX = 60 * 1024 * 1024; // above this, offer download rather than in-browser playback
const TEXT_MAX = 2 * 1024 * 1024;

export function previewMode(item) {
  if (!item || item.isDirectory) return null;
  const ext = item.name.split('.').pop().toLowerCase();
  if (item.kind === 'image' && ext !== 'svg' && ext !== 'heic') return 'image';
  if (item.kind === 'pdf') return 'pdf';
  if (ext === 'csv' || ext === 'tsv') return 'csv';
  if (TEXT_KINDS.includes(item.kind)) return 'text';
  if ((item.kind === 'video' && ['mp4', 'webm'].includes(ext)) || (item.kind === 'audio' && ['mp3', 'wav', 'ogg', 'm4a'].includes(ext))) return 'media';
  return null;
}

function Body({ item, mode }) {
  const [url, setUrl] = useState(null);
  const [text, setText] = useState(null);
  const [error, setError] = useState(null);

  const tooBigText = (mode === 'text' || mode === 'csv') && item.size > TEXT_MAX;
  const tooBigMedia = mode === 'media' && item.size > STREAM_MEDIA_MAX;

  useEffect(() => {
    let cancelled = false;
    setUrl(null); setText(null); setError(null);
    if (!mode || tooBigText || tooBigMedia) return undefined;
    const job = mode === 'text' || mode === 'csv'
      ? fileService.text(item.path).then((d) => !cancelled && setText(d.content))
      : fileService.link(item.path, 'inline').then((u) => !cancelled && setUrl(u));
    job.catch((e) => !cancelled && setError(e.message));
    return () => { cancelled = true; };
  }, [item.path, mode, tooBigText, tooBigMedia]);

  if (!mode || tooBigText || tooBigMedia) {
    return (
      <div className="flex flex-col items-center py-20 text-center text-white/80">
        <FileIcon kind={item.kind} size={56} />
        <p className="mt-4 text-[15px]">
          {tooBigMedia ? `This file is ${formatBytes(item.size)}. Download it to play it.` : tooBigText ? 'This file is too large to preview.' : 'No preview available for this file type.'}
        </p>
        <Button variant="primary" icon={Download} className="mt-4" onClick={() => fileService.download(item.path)}>Download</Button>
      </div>
    );
  }
  if (error) return <p className="py-20 text-center text-[14px] text-[#f28b82]">{error}</p>;
  if (!url && text === null) return <div className="text-white/80"><Loader label="Fetching from the SD card…" className="text-white/70" /></div>;

  if (mode === 'image') return <img src={url} alt={item.name} className="mx-auto max-h-full max-w-full object-contain" />;
  if (mode === 'pdf') return <iframe src={url} title={item.name} className="h-full w-full rounded bg-white" />;
  if (mode === 'media')
    return item.kind === 'video'
      ? <video src={url} controls className="mx-auto max-h-full max-w-full" />
      : <audio src={url} controls className="mx-auto mt-20 w-full max-w-lg" />;
  if (mode === 'text')
    return <pre className="h-full overflow-auto rounded bg-white p-4 font-mono text-[12.5px] leading-relaxed whitespace-pre-wrap text-ink">{text}</pre>;

  const { rows, truncated } = parseCsv(text, item.name.toLowerCase().endsWith('.tsv') ? '\t' : ',');
  return (
    <div className="h-full overflow-auto rounded bg-white">
      <table className="min-w-full border-collapse text-[12.5px]">
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className={i === 0 ? 'sticky top-0 bg-side font-medium' : 'border-t border-line-2'}>
              <td className="border-r border-line px-2 py-1 text-right text-muted select-none">{i + 1}</td>
              {r.map((c, j) => <td key={j} className="border-r border-line-2 px-2.5 py-1 whitespace-nowrap">{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {truncated && <p className="p-3 text-[12px] text-muted">Showing the first 500 rows. Download the file to see everything.</p>}
    </div>
  );
}

export default function FilePreview({ item, onClose }) {
  const [showInfo, setShowInfo] = useState(false);
  useEffect(() => {
    if (!item) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, onClose]);
  if (!item) return null;
  const mode = previewMode(item);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#1c1d1f]" role="dialog" aria-modal="true" aria-label={`Preview ${item.name}`}>
      <div className="flex h-14 shrink-0 items-center gap-3 px-3 text-white md:px-4">
        <button onClick={onClose} className="rounded-full p-2 hover:bg-white/10" aria-label="Close preview"><X size={20} /></button>
        <FileIcon kind={item.kind} size={20} />
        <p className="min-w-0 flex-1 truncate text-[15px]">{item.name}</p>
        <button onClick={() => setShowInfo((s) => !s)} className={`rounded-full p-2 hover:bg-white/10 ${showInfo ? 'bg-white/15' : ''}`} aria-label="File information"><Info size={19} /></button>
        <button onClick={() => fileService.download(item.path)} className="rounded-full p-2 hover:bg-white/10" aria-label="Download"><Download size={19} /></button>
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="min-w-0 flex-1 p-3 md:p-6">
          <Body item={item} mode={mode} />
        </div>
        {showInfo && (
          <aside className="w-80 shrink-0 overflow-y-auto border-l border-white/10 bg-white p-5 max-md:absolute max-md:inset-y-14 max-md:right-0">
            <FileDetails item={item} />
          </aside>
        )}
      </div>
    </div>
  );
}
