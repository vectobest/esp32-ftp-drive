import { LoaderCircle } from 'lucide-react';

const variants = {
  primary: 'bg-brand text-white hover:bg-brand-dark disabled:bg-ink/35',
  secondary: 'bg-white text-ink border border-line hover:border-ink/25 disabled:text-faint/60',
  ghost: 'text-ink hover:bg-hover disabled:text-faint/50 disabled:hover:bg-transparent',
  danger: 'bg-bad text-white hover:bg-[#991b1b] disabled:bg-bad/50',
};

/** Pill-shaped button. Small: 10px 24px padding; hero size lives on the landing page. */
export default function Button({ variant = 'secondary', icon: Icon, loading, children, className = '', size = 'md', ...props }) {
  const sz = size === 'sm' ? 'h-8 px-4 text-[13px]' : 'h-10 px-6 text-[14px]';
  const iconOnly = !children || (Array.isArray(children) && children.every((c) => !c));
  return (
    <button
      type="button"
      {...props}
      disabled={props.disabled || loading}
      className={`pill-hover inline-flex items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap ${sz} ${variants[variant]} ${className}`}
    >
      {loading ? <LoaderCircle size={16} className="animate-spin" /> : Icon && <Icon size={16} strokeWidth={2} />}
      {children}
    </button>
  );
}
