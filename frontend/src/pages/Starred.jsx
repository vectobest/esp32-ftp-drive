import { Star } from 'lucide-react';
import { fileService } from '../services/fileService';
import { useFileActions } from '../context/FileActionsContext';
import { useRemoteList } from '../hooks/useRemoteList';
import FileTable from '../components/files/FileTable';
import PageHeader from './PageHeader';
import Loader from '../components/common/Loader';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import { formatDate, parentPath } from '../utils/format';

const columns = [
  { key: 'location', label: 'Location', className: 'w-[240px]', render: (i) => <span className="block truncate font-mono text-[12px]">{parentPath(i.path)}</span> },
  { key: 'starredAt', label: 'Starred', className: 'w-[130px]', render: (i) => formatDate(i.starredAt) },
];

export default function Starred() {
  const actions = useFileActions();
  const { data, error, loading, reload } = useRemoteList(
    () => fileService.starred().then((rows) => rows.map((r) => ({ ...r, starred: true }))),
    [actions.version]
  );
  return (
    <div className="px-3 pb-20 md:px-6">
      <PageHeader title="Starred" />
      {loading && !data ? <Loader /> : error ? <ErrorState error={error} onRetry={reload} /> : !data.length ? (
        <EmptyState icon={Star} title="No starred files" hint="Star files and folders from their ⋮ menu to find them quickly here." />
      ) : (
        <FileTable items={data} columns={columns} onOpen={actions.open} actions={(i) => actions.actionsFor(i, { showLocation: true })} />
      )}
    </div>
  );
}
