import { Upload, FolderPlus, Pencil, Trash2, RefreshCw, Download, X } from 'lucide-react';
import Button from '../common/Button';

export default function FileToolbar({ selectedItems, onUpload, onNewFolder, onRename, onDelete, onDownload, onRefresh, onClear, refreshing, disabled }) {
  const n = selectedItems.length;
  const one = n === 1 ? selectedItems[0] : null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="primary" icon={Upload} onClick={onUpload} disabled={disabled}>Upload</Button>
      <Button icon={FolderPlus} onClick={onNewFolder} disabled={disabled}>New Folder</Button>
      <div className="mx-1 hidden h-6 w-px bg-line sm:block" />
      <Button variant="ghost" icon={Pencil} onClick={onRename} disabled={!one || disabled} title="Rename">
        <span className="hidden sm:inline">Rename</span>
      </Button>
      <Button variant="ghost" icon={Download} onClick={onDownload} disabled={!one || one.isDirectory || disabled} title="Download">
        <span className="hidden sm:inline">Download</span>
      </Button>
      <Button variant="ghost" icon={Trash2} onClick={onDelete} disabled={!n || disabled} title="Delete">
        <span className="hidden sm:inline">Delete</span>
      </Button>
      <Button variant="ghost" icon={RefreshCw} onClick={onRefresh} loading={refreshing} title="Refresh">
        <span className="hidden sm:inline">Refresh</span>
      </Button>
      {n > 0 && (
        <span className="ml-auto flex items-center gap-1 text-[13px] text-ink-2">
          {n} selected
          <button onClick={onClear} className="rounded-full p-1 text-muted hover:bg-hover" aria-label="Clear selection"><X size={15} /></button>
        </span>
      )}
    </div>
  );
}
