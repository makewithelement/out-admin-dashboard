export function InfoNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--sage-soft)] px-4 py-3 text-sm leading-relaxed text-[var(--muted-strong)]">
      {children}
    </div>
  );
}
