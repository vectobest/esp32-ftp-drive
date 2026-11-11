import { Clock, RefreshCw } from 'lucide-react';
import { fileService } from '../services/fileService';
import { useFileActions } from '../context/FileActionsContext';
import { useRemoteList } from '../hooks/useRemoteList';
import FileTable from '../components/files/FileTable';
import PageHeader from './PageHeader';
import Loader from '../components/common/Loader';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import Button from '../components/common/Button';
import { formatDateTime, formatBytes, parentPath } from '../utils/format';

const ACTION_LABEL = { upload: 'Uploaded', download: 'Downloaded', preview: 'Opened', create_folder: 'Created', rename: 'Renamed', restore: 'Restored' };

const columns = [
  { key: 'location', label: 'Location', className: 'w-[200px]', render: (i) => <span className="block truncate font-mono text-[12px]" title={parentPath(i.path)}>{parentPath(i.path)}</span> },
  { key: 'size', label: 'Size', className: 'w-[100px]', render: (i) => (i.isDirectory ? '—' : formatBytes(i.size)) },
  { key: 'activity', label: 'Activity', className: 'w-[210px]', render: (i) => `${ACTION_LABEL[i.action] || i.action} · ${formatDateTime(i.at)}` },
];

export default function Recent() {
  const actions = useFileActions();
  const { data, error, loading, reload } = useRemoteList(fileService.recent, [actions.version]);
  return (
    <div className="px-3 pb-20 md:px-6">
      <PageHeader title="Recent"><Button variant="ghost" icon={RefreshCw} onClick={reload} loading={loading}>Refresh</Button></PageHeader>
      {loading && !data ? <Loader /> : error ? <ErrorState error={error} onRetry={reload} /> : !data.length ? (
        <EmptyState icon={Clock} title="Nothing here yet" hint="Files you upload, open or download show up here." />
      ) : (
        <FileTable items={data} columns={columns} onOpen={actions.open} actions={(i) => actions.actionsFor(i, { showLocation: true })} />
      )}
    </div>
  );
}
