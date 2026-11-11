import { Search, X } from 'lucide-react';

export default function SearchInput({ value, onChange, onSubmit, placeholder = 'Search in My Drive', className = '' }) {
  return (
    <form
      role="search"
      className={`flex h-11 items-center gap-2.5 rounded-full border border-line bg-white px-5 transition-colors focus-within:border-ink/40 ${className}`}
      onSubmit={(e) => { e.preventDefault(); onSubmit?.(value); }}
    >
      <Search size={18} className="shrink-0 text-muted" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-faint"
        aria-label="Search files"
      />
      {value && (
        <button type="button" onClick={() => onChange('')} className="rounded-full p-1 text-muted hover:bg-hover" aria-label="Clear search">
          <X size={16} />
        </button>
      )}
    </form>
  );
}
