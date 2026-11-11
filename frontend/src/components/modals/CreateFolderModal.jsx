import { useEffect, useState } from 'react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import { fileService } from '../../services/fileService';
import { validateName } from './validateName';

export default function CreateFolderModal({ open, path, onClose, onCreated, toast }) {
  const [name, setName] = useState('Untitled folder');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  useEffect(() => { if (open) { setName('Untitled folder'); setError(null); } }, [open]);

  const submit = async (e) => {
    e.preventDefault();
    const problem = validateName(name);
    if (problem) return setError(problem);
    setBusy(true);
    try {
      const r = await fileService.createFolder(path, name.trim());
      toast.success(`Folder "${r.data.name}" created`);
      onCreated?.(r.data);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} title="New folder" onClose={onClose}>
      <form onSubmit={submit}>
        <input
          autoFocus
          onFocus={(e) => e.target.select()}
          value={name}
          onChange={(e) => { setName(e.target.value); setError(null); }}
          className="h-11 w-full rounded-full border border-line px-5 text-[14px] outline-none focus:border-ink/50"
          aria-label="Folder name"
        />
        {error && <p className="mt-2 text-[12.5px] text-bad">{error}</p>}
        <div className="flex justify-end gap-2 pt-5 pb-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" loading={busy}>Create</Button>
        </div>
      </form>
    </Modal>
  );
}
