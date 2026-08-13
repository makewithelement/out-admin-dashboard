export function EmptyState({
  title = "Keine Daten verfügbar",
  message,
}: {
  title?: string;
  message: string;
}) {
  return (
    <div className="rounded-[var(--radius)] border border-dashed border-[var(--border-strong)] bg-[var(--surface)] px-6 py-12 text-center">
      <p className="text-sm font-medium text-[var(--foreground)]">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-sm text-[var(--muted)]">
        {message}
      </p>
    </div>
  );
}
