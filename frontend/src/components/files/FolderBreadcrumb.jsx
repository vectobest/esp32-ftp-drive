import { ChevronRight } from 'lucide-react';

export default function FolderBreadcrumb({ path, onNavigate, rootLabel = 'My Drive' }) {
  const parts = path.split('/').filter(Boolean);
  const crumbs = [{ label: rootLabel, path: '/' }, ...parts.map((p, i) => ({ label: p, path: '/' + parts.slice(0, i + 1).join('/') }))];
  return (
    <nav aria-label="Folder path" className="flex min-w-0 items-center font-display text-[34px] leading-tight tracking-[-0.8px]">
      {crumbs.map((c, i) => {
        const last = i === crumbs.length - 1;
        return (
          <span key={c.path} className={`flex min-w-0 items-center ${last ? '' : 'shrink-0'}`}>
            {i > 0 && <ChevronRight size={22} strokeWidth={1.5} className="mx-0.5 shrink-0 text-faint" />}
            {last ? (
              <h1 className="truncate px-2 py-1 font-normal text-ink">{c.label}</h1>
            ) : (
              <button onClick={() => onNavigate(c.path)} className="max-w-[200px] truncate rounded-full px-3 py-0.5 text-muted hover:bg-hover hover:text-ink">
                {c.label}
              </button>
            )}
          </span>
        );
      })}
    </nav>
  );
}
