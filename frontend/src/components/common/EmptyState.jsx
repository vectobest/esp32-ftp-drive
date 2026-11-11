export default function EmptyState({ icon: Icon, title, hint, action }) {
  return (
    <div className="fade-rise-quick flex flex-col items-center px-6 py-20 text-center">
      {Icon && <Icon size={40} strokeWidth={1.4} className="mb-3 text-[#b9bec4]" />}
      <p className="font-display text-[28px] leading-tight tracking-[-0.5px] text-ink">{title}</p>
      {hint && <p className="mt-2 max-w-sm text-[14px] leading-relaxed text-muted">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
