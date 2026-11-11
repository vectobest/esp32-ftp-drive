import { Upload, RefreshCw, CircleCheck, CircleX } from 'lucide-react';
import { fileService } from '../services/fileService';
import { useFileActions } from '../context/FileActionsContext';
import { useRemoteList } from '../hooks/useRemoteList';
import { useUpload } from '../hooks/useUpload';
import PageHeader from './PageHeader';
import Loader from '../components/common/Loader';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import Button from '../components/common/Button';
import FileIcon from '../components/files/FileIcon';
import { formatBytes, formatDateTime } from '../utils/format';
import { useEffect } from 'react';

function duration(ms) {
  if (!ms) return '';
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;
}

export default function Uploads() {
  const actions = useFileActions();
  const { uploads } = useUpload();
  const finished = uploads.filter((u) => u.phase === 'done' || u.phase === 'failed').length;
  const { data, error, loading, reload } = useRemoteList(fileService.uploads, [actions.version]);
  useEffect(() => { if (finished) reload(); }, [finished]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="px-3 pb-20 md:px-6">
      <PageHeader title="Uploads"><Button variant="ghost" icon={RefreshCw} onClick={reload} loading={loading}>Refresh</Button></PageHeader>
      {loading && !data ? <Loader /> : error ? <ErrorState error={error} onRetry={reload} /> : !data.length ? (
        <EmptyState icon={Upload} title="No uploads yet" hint="Every upload you make is logged here, including failed ones." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-[13px]">
            <thead>
              <tr className="h-11 border-b border-line text-left text-ink-2">
                <th className="pl-3 font-medium">File name</th>
                <th className="w-[100px] font-medium">Size</th>
                <th className="w-[190px] font-medium">Uploaded</th>
                <th className="w-[150px] font-medium">Status</th>
                <th className="w-[200px] font-medium">Destination</th>
              </tr>
            </thead>
            <tbody>
              {data.map((u) => (
                <tr key={u.id} className="border-b border-line-2 hover:bg-[#f6f7f8]">
                  <td className="py-2.5 pl-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <FileIcon kind={u.kind} />
                      {u.status === 'completed' ? (
                        <button className="truncate font-medium hover:underline" onClick={() => actions.openFolder(u.destination)} title={`Open ${u.destination}`}>{u.name}</button>
                      ) : <span className="truncate font-medium">{u.name}</span>}
                    </div>
                  </td>
                  <td className="text-muted">{formatBytes(u.size)}</td>
                  <td className="text-muted">{formatDateTime(u.startedAt)}{u.durationMs ? <span className="text-[11.5px]"> · {duration(u.durationMs)}</span> : null}</td>
                  <td>
                    {u.status === 'completed'
                      ? <span className="inline-flex items-center gap-1.5 text-ok"><CircleCheck size={15} /> Completed</span>
                      : <span className="inline-flex items-center gap-1.5 text-bad" title={u.error}><CircleX size={15} /> Failed</span>}
                    {u.status === 'failed' && u.error && <p className="max-w-[220px] truncate text-[11.5px] text-muted" title={u.error}>{u.error}</p>}
                  </td>
                  <td className="truncate pr-3 font-mono text-[12px] text-muted">{u.destination}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
