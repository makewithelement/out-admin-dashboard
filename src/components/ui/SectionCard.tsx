export function SectionCard({
  title,
  description,
  children,
  className = "",
}: {
  title?: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-raised)] shadow-[var(--shadow-soft)] ${className}`}
    >
      {title || description ? (
        <div className="border-b border-[var(--border)] px-5 py-4">
          {title ? (
            <h2 className="text-sm font-semibold text-[var(--foreground)]">
              {title}
            </h2>
          ) : null}
          {description ? (
            <p className="mt-1 text-xs text-[var(--muted)]">{description}</p>
          ) : null}
        </div>
      ) : null}
      <div className="p-5">{children}</div>
    </section>
  );
}
