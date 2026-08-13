export function ErrorState({
  title = "Daten konnten nicht geladen werden",
  message,
}: {
  title?: string;
  message: string;
}) {
  return (
    <div
      className="rounded-[var(--radius)] border border-[var(--danger-border)] bg-[var(--danger-bg)] px-5 py-4"
      role="alert"
    >
      <p className="text-sm font-medium text-[var(--danger)]">{title}</p>
      <p className="mt-1 text-sm text-[var(--danger)]/90">{message}</p>
    </div>
  );
}

/** Alias for existing imports. */
export function ErrorBanner({ message }: { message: string }) {
  return <ErrorState message={message} />;
}
