import { Star } from 'lucide-react';
import FileIcon from './FileIcon';
import FileContextMenu from './FileContextMenu';

export default function FileRow({ item, columns, selectable, selected, onToggle, onOpen, actions }) {
  return (
    <tr
      className={`group border-b border-line-2 transition-colors ${selected ? 'bg-brand-soft' : 'hover:bg-[#f8fafc]'}`}
      onClick={(e) => selectable && onToggle(item.path, e.metaKey || e.ctrlKey || e.shiftKey)}
      onDoubleClick={() => onOpen(item)}
    >
      {selectable && (
        <td className="w-11 pl-4" onClick={(e) => e.stopPropagation()}>
          <input type="checkbox" checked={selected} onChange={() => onToggle(item.path, true)} aria-label={`Select ${item.name}`} />
        </td>
      )}
      <td className="py-0 pr-4 pl-3">
        <div className="flex h-12 min-w-0 items-center gap-3.5">
          <FileIcon kind={item.kind} />
          <button
            onClick={(e) => { e.stopPropagation(); onOpen(item); }}
            className="min-w-0 truncate text-left text-[14px] font-medium text-ink hover:underline"
            title={item.name}
          >
            {item.name}
          </button>
          {item.starred && <Star size={13} className="shrink-0 fill-[#5f6368] text-[#5f6368]" aria-label="Starred" />}
        </div>
      </td>
      {columns.map((c) => (
        <td key={c.key} className={`pr-4 text-[13px] whitespace-nowrap text-muted ${c.className || ''}`}>{c.render(item)}</td>
      ))}
      <td className="w-12 pr-3 text-right">
        <div className="opacity-100 lg:opacity-60 lg:group-hover:opacity-100">
          <FileContextMenu actions={actions(item)} label={`Actions for ${item.name}`} />
        </div>
      </td>
    </tr>
  );
}
