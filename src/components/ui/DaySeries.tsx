import Link from "next/link";

export function DataTable({
  headers,
  children,
}: {
  headers: string[];
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-x-auto rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-raised)] shadow-[var(--shadow-soft)]">
      <table className="min-w-full text-left text-sm">
        <thead className="sticky top-0 border-b border-[var(--border)] bg-[var(--surface-muted)]/90 backdrop-blur-sm">
          <tr>
            {headers.map((header) => (
              <th
                key={header}
                className="whitespace-nowrap px-4 py-3 text-[0.7rem] font-medium uppercase tracking-[0.06em] text-[var(--muted)]"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border)]">{children}</tbody>
      </table>
    </div>
  );
}

export function DaySeries({
  dayKeys,
  values,
  label,
}: {
  dayKeys: string[];
  values: Record<string, number>;
  label: string;
}) {
  const max = Math.max(1, ...dayKeys.map((k) => values[k] ?? 0));
  const total = dayKeys.reduce((sum, key) => sum + (values[key] ?? 0), 0);

  return (
    <div>
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <p className="text-sm font-semibold text-[var(--foreground)]">{label}</p>
        <p className="text-xs tabular-nums text-[var(--muted)]">
          Summe 7 Tage: {total}
        </p>
      </div>
      <ul className="space-y-3">
        {dayKeys.map((key) => {
          const count = values[key] ?? 0;
          const width = `${(count / max) * 100}%`;
          return (
            <li
              key={key}
              className="grid grid-cols-[5.5rem_1fr_2rem] items-center gap-3 text-sm sm:grid-cols-[7rem_1fr_2.5rem]"
            >
              <span className="truncate tabular-nums text-[var(--muted)]">
                {key}
              </span>
              <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                <div
                  className="h-full rounded-full bg-[var(--accent)] transition-[width]"
                  style={{ width }}
                />
              </div>
              <span className="text-right tabular-nums text-[var(--foreground)]">
                {count}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function Pagination({
  page,
  pageSize,
  total,
  basePath,
}: {
  page: number;
  pageSize: number;
  total: number;
  basePath: string;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (totalPages <= 1) return null;

  const prev = page > 1 ? page - 1 : null;
  const next = page < totalPages ? page + 1 : null;

  return (
    <div className="mt-6 flex flex-col gap-3 text-sm text-[var(--muted)] sm:flex-row sm:items-center sm:justify-between">
      <span>
        Seite {page} von {totalPages} · {total} Einträge
      </span>
      <div className="flex gap-2">
        {prev ? (
          <Link
            href={`${basePath}?page=${prev}`}
            className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-1.5 text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
          >
            Zurück
          </Link>
        ) : (
          <span className="rounded-[var(--radius-sm)] border border-transparent px-3 py-1.5 opacity-40">
            Zurück
          </span>
        )}
        {next ? (
          <Link
            href={`${basePath}?page=${next}`}
            className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-1.5 text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
          >
            Weiter
          </Link>
        ) : (
          <span className="rounded-[var(--radius-sm)] border border-transparent px-3 py-1.5 opacity-40">
            Weiter
          </span>
        )}
      </div>
    </div>
  );
}
