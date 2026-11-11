export default function PageHeader({ title, children }) {
  return (
    <div className="flex min-h-16 flex-wrap items-center gap-3 border-b border-line py-4">
      <h1 className="px-2 font-display text-[34px] leading-tight tracking-[-0.8px]">{title}</h1>
      <div className="ml-auto flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}
