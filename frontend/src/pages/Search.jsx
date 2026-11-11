import { useSearchParams } from 'react-router-dom';
import { SearchX } from 'lucide-react';
import { fileService } from '../services/fileService';
import { useFileActions } from '../context/FileActionsContext';
import { useRemoteList } from '../hooks/useRemoteList';
import FileTable, { COLUMNS } from '../components/files/FileTable';
import PageHeader from './PageHeader';
import Loader from '../components/common/Loader';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import { formatDateTime } from '../utils/format';

const columns = [
  {
    key: 'location', label: 'Location', className: 'w-[220px]',
    render: (i) => <span className="block truncate font-mono text-[12px]" title={i.parent}>{i.parent}</span>,
  },
  COLUMNS.size,
  COLUMNS.modified,
];

export default function Search() {
  const [params] = useSearchParams();
  const q = params.get('q') || '';
  const actions = useFileActions();
  const { data, error, loading, reload } = useRemoteList(() => fileService.search(q), [q, actions.version]);

  return (
    <div className="px-3 pb-20 md:px-6">
      <PageHeader title={`Results for “${q}”`}>
        {data?.indexedAt && (
          <span className="text-[12px] text-muted">
            {data.indexedCount} items indexed · {formatDateTime(data.indexedAt)}{data.truncated ? ' (index capped)' : ''}
          </span>
        )}
      </PageHeader>
      {loading && !data ? <Loader label="Searching the SD card…" /> : error ? <ErrorState error={error} onRetry={reload} /> : !data.results.length ? (
        <EmptyState icon={SearchX} title="No matching files or folders" hint="Search matches any part of a file or folder name, ignoring case." />
      ) : (
        <FileTable items={data.results} columns={columns} onOpen={actions.open} actions={(i) => actions.actionsFor(i, { showLocation: true })} />
      )}
    </div>
  );
}
