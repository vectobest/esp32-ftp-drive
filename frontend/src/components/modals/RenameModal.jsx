import { useEffect, useRef, useState } from 'react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import { fileService } from '../../services/fileService';
import { validateName } from './validateName';

export default function RenameModal({ item, onClose, onRenamed, toast }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const input = useRef(null);

  useEffect(() => {
    if (!item) return;
    setName(item.name);
    setError(null);
    // Select the name without the extension, the way desktop file managers do.
    requestAnimationFrame(() => {
      const dot = item.isDirectory ? -1 : item.name.lastIndexOf('.');
      input.current?.setSelectionRange(0, dot > 0 ? dot : item.name.length);
    });
  }, [item]);

  const submit = async (e) => {
    e.preventDefault();
    const problem = validateName(name);
    if (problem) return setError(problem);
    if (name.trim() === item.name) return onClose();
    setBusy(true);
    try {
      const r = await fileService.renameFile(item.path, name.trim());
      toast.success(`Renamed to "${r.data.name}"`);
      onRenamed?.(r.data);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={!!item} title="Rename" onClose={onClose}>
      <form onSubmit={submit}>
        <input
          ref={input}
          autoFocus
          value={name}
          onChange={(e) => { setName(e.target.value); setError(null); }}
          className="h-11 w-full rounded-full border border-line px-5 text-[14px] outline-none focus:border-ink/50"
          aria-label="New name"
        />
        {error && <p className="mt-2 text-[12.5px] text-bad">{error}</p>}
        <div className="flex justify-end gap-2 pt-5 pb-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" loading={busy}>OK</Button>
        </div>
      </form>
    </Modal>
  );
}
