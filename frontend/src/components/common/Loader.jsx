import { LoaderCircle } from 'lucide-react';

export default function Loader({ label = 'Loading…', className = '' }) {
  return (
    <div className={`flex items-center justify-center gap-2 py-16 text-[13px] text-muted ${className}`}>
      <LoaderCircle size={18} className="animate-spin" /> {label}
    </div>
  );
}
