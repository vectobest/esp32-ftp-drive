import { useState } from 'react';
import { Trash2, RotateCcw, X } from 'lucide-react';
import { fileService } from '../services/fileService';
import { useFileActions } from '../context/FileActionsContext';
import { useRemoteList } from '../hooks/useRemoteList';
import { useToast } from '../components/common/Toast';
import { useDevice } from '../context/DeviceContext';
import PageHeader from './PageHeader';
import Loader from '../components/common/Loader';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import Button from '../components/common/Button';
import FileIcon from '../components/files/FileIcon';
import FileContextMenu from '../components/files/FileContextMenu';
import DeleteConfirmModal from '../components/modals/DeleteConfirmModal';
import { formatBytes, formatDateTime, parentPath } from '../utils/format';

export default function Trash() {
  const actions = useFileActions();
  const toast = useToast();
  const { refreshStorage } = useDevice();
  const { data, error, loading, reload } = useRemoteList(fileService.trash, [actions.version]);
  const [selected, setSelected] = useState(new Set());
  const [confirm, setConfirm] = useState(null); // { items, all }
  const [restoring, setRestoring] = useState(false);

  const items = data || [];
  const chosen = items.filter((i) => selected.has(i.id));

  const after = () => { setSelected(new Set()); reload(); refreshStorage(); actions.changed(); };

  const restore = async (list) => {
    setRestoring(true);
    try {
      const r = await fileService.restore(list.map((i) => i.id));
      toast.success(r.restored.length === 1 ? `Restored to ${r.restored[0]}` : r.message);
    } catch (err) {
      toast.error(err.data?.failed?.[0]?.error || err.message);
    } finally {
      setRestoring(false);
      after();
    }
  };

  const destroy = async () => {
    try {
      if (confirm.all) {
        const r = await fileService.emptyTrash();
        toast.success(r.message);
      } else {
        for (const i of confirm.items) await fileService.deleteForever(i.id);
        toast.success(`${confirm.items.length} item(s) deleted forever`);
      }
    } catch (err) {
      toast.error(err.message);
    }
    after();
  };

  const toggle = (id) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const allOn = items.length > 0 && items.every((i) => selected.has(i.id));

  return (
    <div className="px-3 pb-20 md:px-6">
      <PageHeader title="Trash">
        {chosen.length > 0 && (
          <>
            <Button icon={RotateCcw} onClick={() => restore(chosen)} loading={restoring}>Restore ({chosen.length})</Button>
            <Button variant="ghost" icon={X} onClick={() => setConfirm({ items: chosen })}>Delete forever</Button>
          </>
        )}
        <Button variant="ghost" icon={Trash2} disabled={!items.length} onClick={() => setConfirm({ items, all: true })}>Empty trash</Button>
      </PageHeader>
      <p className="px-2 py-3 text-[13px] text-muted">Items in Trash still use space on the SD card until you delete them forever.</p>

      {loading && !data ? <Loader /> : error ? <ErrorState error={error} onRetry={reload} /> : !items.length ? (
        <EmptyState icon={Trash2} title="Trash is empty" hint="Deleted files land here first, so you can restore them." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-[13px]">
            <thead>
              <tr className="h-11 border-b border-line text-left text-ink-2">
                <th className="w-11 pl-4"><input type="checkbox" checked={allOn} onChange={(e) => setSelected(e.target.checked ? new Set(items.map((i) => i.id)) : new Set())} aria-label="Select all" /></th>
                <th className="pl-3 font-medium">Name</th>
                <th className="w-[100px] font-medium">Size</th>
                <th className="w-[220px] font-medium">Original location</th>
                <th className="w-[180px] font-medium">Deleted</th>
                <th className="w-12" />
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id} className={`border-b border-line-2 ${selected.has(i.id) ? 'bg-brand-soft' : 'hover:bg-[#f6f7f8]'}`} onClick={() => toggle(i.id)}>
                  <td className="pl-4" onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={selected.has(i.id)} onChange={() => toggle(i.id)} aria-label={`Select ${i.name}`} /></td>
                  <td className="py-3 pl-3"><div className="flex min-w-0 items-center gap-3.5"><FileIcon kind={i.kind} /><span className="truncate text-[14px] font-medium">{i.name}</span></div></td>
                  <td className="text-muted">{i.isDirectory ? '—' : formatBytes(i.size)}</td>
                  <td className="truncate font-mono text-[12px] text-muted">{parentPath(i.originalPath)}</td>
                  <td className="text-muted">{formatDateTime(i.deletedAt)}{i.deletedBy ? <span className="block text-[11.5px]">by {i.deletedBy}</span> : null}</td>
                  <td className="pr-3 text-right" onClick={(e) => e.stopPropagation()}>
                    <FileContextMenu actions={[
                      { label: 'Restore', icon: RotateCcw, onClick: () => restore([i]) },
                      { divider: true },
                      { label: 'Delete forever', icon: Trash2, danger: true, onClick: () => setConfirm({ items: [i] }) },
                    ]} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <DeleteConfirmModal
        open={!!confirm}
        permanent
        items={confirm?.items || []}
        title={confirm?.all ? 'Empty trash?' : undefined}
        confirmLabel={confirm?.all ? 'Empty trash' : undefined}
        body={confirm?.all ? `All ${items.length} item(s) in Trash will be erased from the SD card. This can't be undone.` : undefined}
        onConfirm={destroy}
        onClose={() => setConfirm(null)}
      />
    </div>
  );
}
