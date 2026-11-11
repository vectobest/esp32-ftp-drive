import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FolderOpen, CloudUpload } from 'lucide-react';
import { useFiles } from '../hooks/useFiles';
import { useDevice } from '../context/DeviceContext';
import { useFileActions } from '../context/FileActionsContext';
import FolderBreadcrumb from '../components/files/FolderBreadcrumb';
import FileToolbar from '../components/files/FileToolbar';
import FileTable from '../components/files/FileTable';
import FileUpload from '../components/files/FileUpload';
import Loader from '../components/common/Loader';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import Button from '../components/common/Button';

export default function MyDrive() {
  const [params] = useSearchParams();
  const urlPath = params.get('path') || '/';
  const files = useFiles();
  const { connected, status, refreshAll } = useDevice();
  const actions = useFileActions();
  const uploader = useRef(null);

  // URL is the source of truth for the open folder (so back/forward and links work).
  useEffect(() => { if (urlPath !== files.currentPath) files.openFolder(urlPath); }, [urlPath]); // eslint-disable-line react-hooks/exhaustive-deps

  const offline = status !== null && !connected;
  const { items, loading, error, selectedItems } = files;
  const one = selectedItems.length === 1 ? selectedItems[0] : null;

  let content;
  if (loading && !items.length) content = <Loader label="Reading SD card…" />;
  else if (error) content = <ErrorState error={error} onRetry={() => { files.refresh(); refreshAll(); }} />;
  else if (!items.length)
    content = (
      <EmptyState
        icon={files.currentPath === '/' ? CloudUpload : FolderOpen}
        title={files.currentPath === '/' ? 'Your drive is empty' : 'This folder is empty'}
        hint="Drop files here or use the Upload button. Files are written straight to the microSD card."
        action={<Button variant="primary" onClick={() => uploader.current?.open()}>Upload files</Button>}
      />
    );
  else
    content = (
      <FileTable
        items={items}
        selectable
        selected={files.selected}
        onToggle={files.toggleSelect}
        onSelectAll={files.selectAll}
        sort={files.sort}
        onSort={files.setSort}
        onOpen={actions.open}
        actions={(i) => actions.actionsFor(i)}
      />
    );

  return (
    <div className="px-3 pb-24 md:px-6">
      <div className="flex min-h-14 items-center">
        <FolderBreadcrumb path={files.currentPath} onNavigate={actions.openFolder} />
      </div>
      <div className="sticky top-0 z-10 border-b border-line bg-white py-3">
        <FileToolbar
          selectedItems={selectedItems}
          disabled={offline}
          refreshing={loading}
          onUpload={() => uploader.current?.open()}
          onNewFolder={() => actions.newFolder(files.currentPath)}
          onRename={() => one && actions.rename(one)}
          onDownload={() => one && actions.download(one)}
          onDelete={() => selectedItems.length && actions.trash(selectedItems)}
          onRefresh={() => { files.refresh(); refreshAll(); }}
          onClear={files.clearSelection}
        />
        {offline && (
          <p className="mt-3 rounded-md border border-[#f3cfcd] bg-[#fdf1f0] px-3 py-2 text-[13px] text-bad">
            The ESP32 is offline, so changes are disabled. {status?.error}
          </p>
        )}
      </div>
      <FileUpload ref={uploader} destination={files.currentPath} disabled={offline}>
        {content}
      </FileUpload>
    </div>
  );
}
