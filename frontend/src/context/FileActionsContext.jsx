import { createContext, useCallback, useContext, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, Download, Pencil, Star, StarOff, Info, Trash2, FolderOpen } from 'lucide-react';
import { fileService } from '../services/fileService';
import { useFileContext } from './FileContext';
import { useToast } from '../components/common/Toast';
import RenameModal from '../components/modals/RenameModal';
import DeleteConfirmModal from '../components/modals/DeleteConfirmModal';
import CreateFolderModal from '../components/modals/CreateFolderModal';
import FilePreview from '../components/files/FilePreview';
import FileDetails from '../components/files/FileDetails';
import Modal from '../components/common/Modal';

const FileActionsContext = createContext(null);

/*
  One place for every file operation, so My Drive, Search, Starred and Recent behave the same.
  After a successful write it refreshes FileContext + storage and bumps `version`, which pages
  that hold their own lists (Starred, Recent, Search) watch to refetch.
*/
export function FileActionsProvider({ children }) {
  const navigate = useNavigate();
  const toast = useToast();
  const { invalidate, patchItem, clearSelection } = useFileContext();
  const [version, setVersion] = useState(0);
  const [renaming, setRenaming] = useState(null);
  const [trashing, setTrashing] = useState(null);
  const [preview, setPreview] = useState(null);
  const [details, setDetails] = useState(null);
  const [newFolderIn, setNewFolderIn] = useState(null);

  const changed = useCallback(() => { setVersion((v) => v + 1); invalidate(); }, [invalidate]);

  const openFolder = useCallback((path) => navigate(path === '/' ? '/drive' : `/drive?path=${encodeURIComponent(path)}`), [navigate]);
  const open = useCallback((item) => (item.isDirectory ? openFolder(item.path) : setPreview(item)), [openFolder]);

  const download = useCallback(async (item) => {
    try { await fileService.download(item.path); }
    catch (err) { toast.error(err.message); }
  }, [toast]);

  const toggleStar = useCallback(async (item) => {
    try {
      if (item.starred) { await fileService.unstar(item.path); toast.info(`Removed "${item.name}" from Starred`); }
      else { await fileService.star(item.path); toast.success(`Added "${item.name}" to Starred`); }
      patchItem(item.path, { starred: !item.starred });
      setVersion((v) => v + 1);
    } catch (err) { toast.error(err.message); }
  }, [toast, patchItem]);

  const confirmTrash = useCallback(async () => {
    const items = trashing;
    try {
      const r = await fileService.deleteFiles(items.map((i) => i.path));
      toast.success(r.message);
    } catch (err) {
      const done = err.data?.done?.length;
      toast.error(done ? `${done} moved to Trash; ${err.data.failed.length} failed: ${err.data.failed[0]?.error}` : err.message);
    }
    clearSelection();
    changed();
  }, [trashing, toast, clearSelection, changed]);

  const actionsFor = useCallback((item, extra = {}) => [
    item.isDirectory
      ? { label: 'Open', icon: FolderOpen, onClick: () => open(item) }
      : { label: 'Preview', icon: Eye, onClick: () => open(item) },
    !item.isDirectory && { label: 'Download', icon: Download, onClick: () => download(item) },
    extra.showLocation && { label: 'Show file location', icon: FolderOpen, onClick: () => openFolder(item.path.slice(0, item.path.lastIndexOf('/')) || '/') },
    { divider: true },
    { label: 'Rename', icon: Pencil, onClick: () => setRenaming(item) },
    { label: item.starred ? 'Remove from Starred' : 'Add to Starred', icon: item.starred ? StarOff : Star, onClick: () => toggleStar(item) },
    { label: 'File information', icon: Info, onClick: () => setDetails(item) },
    { divider: true },
    { label: 'Move to Trash', icon: Trash2, danger: true, onClick: () => setTrashing([item]) },
  ], [open, download, openFolder, toggleStar]);

  const value = {
    version, open, openFolder, download, toggleStar, actionsFor, changed,
    rename: setRenaming, trash: setTrashing, preview: setPreview, showDetails: setDetails, newFolder: setNewFolderIn,
  };

  return (
    <FileActionsContext.Provider value={value}>
      {children}
      <RenameModal item={renaming} onClose={() => setRenaming(null)} onRenamed={changed} toast={toast} />
      <CreateFolderModal open={newFolderIn !== null} path={newFolderIn || '/'} onClose={() => setNewFolderIn(null)} onCreated={changed} toast={toast} />
      <DeleteConfirmModal open={!!trashing} items={trashing || []} onConfirm={confirmTrash} onClose={() => setTrashing(null)} />
      <FilePreview item={preview} onClose={() => setPreview(null)} />
      <Modal open={!!details} title="File information" onClose={() => setDetails(null)} width="max-w-sm">
        <div className="pb-4"><FileDetails item={details} /></div>
      </Modal>
    </FileActionsContext.Provider>
  );
}

export const useFileActions = () => useContext(FileActionsContext);
