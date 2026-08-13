type StatCardProps = {
  label: string;
  value: string;
  hint?: string;
  unavailable?: boolean;
};

/** KPI card — use for overview metrics. */
export function StatCard({ label, value, hint, unavailable }: StatCardProps) {
  return (
    <article className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-raised)] p-5 shadow-[var(--shadow-soft)] transition-colors hover:border-[var(--border-strong)]">
      <p className="text-[0.7rem] font-medium uppercase tracking-[0.08em] text-[var(--muted)]">
        {label}
      </p>
      <p
        className={`mt-3 text-3xl font-semibold tracking-tight tabular-nums ${
          unavailable
            ? "text-[var(--muted)]"
            : "text-[var(--foreground)]"
        }`}
      >
        {value}
      </p>
      {hint ? (
        <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">{hint}</p>
      ) : null}
    </article>
  );
}

/** @deprecated Prefer StatCard — kept for compatibility. */
export function MetricCard(props: {
  label: string;
  value: string;
  hint?: string;
  resultStatus?: string;
  errorMessage?: string;
}) {
  if (props.resultStatus === "error") {
    return (
      <article className="rounded-[var(--radius)] border border-[var(--danger-border)] bg-[var(--danger-bg)] p-5">
        <p className="text-[0.7rem] font-medium uppercase tracking-[0.08em] text-[var(--muted)]">
          {props.label}
        </p>
        <p className="mt-3 text-sm text-[var(--danger)]" role="alert">
          {props.errorMessage ?? "Daten konnten nicht geladen werden"}
        </p>
      </article>
    );
  }

  const unavailable =
    props.value === "Nicht verfügbar" || props.value === "—";

  return (
    <StatCard
      label={props.label}
      value={props.value}
      hint={props.hint}
      unavailable={unavailable}
    />
  );
}
