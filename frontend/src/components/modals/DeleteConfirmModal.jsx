import { useState } from 'react';
import Modal from '../common/Modal';
import Button from '../common/Button';

/**
 * Generic confirm dialog. For normal deletes the caller moves items to Trash;
 * for Trash it is used with permanent=true.
 */
export default function DeleteConfirmModal({ open, items = [], permanent, title, body, confirmLabel, onConfirm, onClose }) {
  const [busy, setBusy] = useState(false);
  const n = items.length;
  const what = n === 1 ? `"${items[0].name}"` : `${n} items`;
  const run = async () => {
    setBusy(true);
    try { await onConfirm(); onClose(); } finally { setBusy(false); }
  };
  return (
    <Modal
      open={open}
      title={title || (permanent ? 'Delete forever?' : 'Move to Trash?')}
      onClose={busy ? undefined : onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant={permanent ? 'danger' : 'primary'} onClick={run} loading={busy}>
            {confirmLabel || (permanent ? 'Delete forever' : 'Move to Trash')}
          </Button>
        </>
      }
    >
      <p className="text-[14px] leading-relaxed text-ink-2">
        {body || (permanent
          ? <>{what} will be erased from the SD card. This can't be undone.</>
          : <>{what} will be moved to Trash on the SD card. You can restore {n === 1 ? 'it' : 'them'} from Trash.</>)}
      </p>
      {n > 1 && n <= 8 && (
        <ul className="mt-3 space-y-0.5 text-[13px] text-muted">
          {items.map((i) => <li key={i.path || i.id} className="truncate">· {i.name}</li>)}
        </ul>
      )}
    </Modal>
  );
}
