import { ArrowUp, ArrowDown } from 'lucide-react';
import FileRow from './FileRow';
import { formatBytes, formatDate, typeLabel } from '../../utils/format';

export const COLUMNS = {
  size: { key: 'size', label: 'Size', sortable: true, className: 'w-[110px]', render: (i) => (i.isDirectory ? '—' : formatBytes(i.size)) },
  type: { key: 'type', label: 'Type', className: 'w-[120px]', render: typeLabel },
  modified: { key: 'modified', label: 'Modified', sortable: true, className: 'w-[140px]', render: (i) => formatDate(i.modifiedAt) },
};

function SortHeader({ col, sort, onSort, children, className = '' }) {
  if (!col.sortable || !onSort) return <th className={`pr-4 text-left font-medium ${className}`}>{children}</th>;
  const active = sort?.key === col.key;
  const Arrow = sort?.dir === 'desc' ? ArrowDown : ArrowUp;
  return (
    <th className={`pr-4 text-left font-medium ${className}`} aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button
        onClick={() => onSort({ key: col.key, dir: active && sort.dir === 'asc' ? 'desc' : 'asc' })}
        className={`-ml-2 inline-flex items-center gap-1 rounded px-2 py-1 hover:bg-hover ${active ? 'text-ink' : ''}`}
      >
        {children}
        {active && <Arrow size={14} />}
      </button>
    </th>
  );
}

/**
 * Generic file list used by My Drive, Search, Starred and Recent.
 * columns: array of column defs (see COLUMNS) shown after Name.
 */
export default function FileTable({
  items, columns = [COLUMNS.size, COLUMNS.type, COLUMNS.modified], selectable = false, selected, onToggle,
  onSelectAll, sort, onSort, onOpen, actions,
}) {
  const allSelected = selectable && items.length > 0 && items.every((i) => selected.has(i.path));
  const someSelected = selectable && !allSelected && items.some((i) => selected.has(i.path));
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[680px] table-fixed border-collapse">
        <colgroup>
          {selectable && <col className="w-11" />}
          <col />
          {columns.map((c) => <col key={c.key} className={c.className} />)}
          <col className="w-12" />
        </colgroup>
        <thead>
          <tr className="h-11 border-b border-line text-[12.5px] tracking-[0.01em] text-faint">
            {selectable && (
              <th className="pl-4 text-left">
                <input
                  type="checkbox"
                  checked={allSelected}
                  ref={(el) => el && (el.indeterminate = someSelected)}
                  onChange={(e) => onSelectAll(e.target.checked)}
                  aria-label="Select all"
                />
              </th>
            )}
            <SortHeader col={{ key: 'name', sortable: true }} sort={sort} onSort={onSort} className="pl-3">Name</SortHeader>
            {columns.map((c) => <SortHeader key={c.key} col={c} sort={sort} onSort={onSort}>{c.label}</SortHeader>)}
            <th><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <FileRow
              key={item.path + (item.id || '')}
              item={item}
              columns={columns}
              selectable={selectable}
              selected={selectable && selected.has(item.path)}
              onToggle={onToggle}
              onOpen={onOpen}
              actions={actions}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
