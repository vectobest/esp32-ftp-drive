import { formatBytes, formatDateTime, parentPath, typeLabel } from '../../utils/format';
import FileIcon from './FileIcon';

function Field({ label, children }) {
  return (
    <div className="py-2">
      <dt className="text-[12px] text-muted">{label}</dt>
      <dd className="mt-0.5 text-[13.5px] break-words text-ink">{children}</dd>
    </div>
  );
}

export default function FileDetails({ item }) {
  if (!item) return null;
  return (
    <div>
      <div className="mb-2 flex items-center gap-3">
        <FileIcon kind={item.kind} size={26} />
        <p className="min-w-0 text-[15px] font-medium break-words">{item.name}</p>
      </div>
      <dl className="divide-y divide-line-2">
        <Field label="Type">{typeLabel(item)}</Field>
        <Field label="Size">{item.isDirectory ? '—' : `${formatBytes(item.size)}${item.size != null ? ` (${item.size.toLocaleString()} bytes)` : ''}`}</Field>
        <Field label="Location"><span className="font-mono text-[12.5px]">{parentPath(item.path)}</span></Field>
        <Field label="Modified">{item.modifiedAt ? formatDateTime(item.modifiedAt) : 'Unknown (no reliable timestamp on the card)'}</Field>
        <Field label="Stored on">microSD card · ESP32-S3</Field>
      </dl>
    </div>
  );
}
