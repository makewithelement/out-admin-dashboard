import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { UNAVAILABLE_METRICS } from "@/lib/queries/unavailable";

export default function UnavailablePage() {
  return (
    <div>
      <PageHeader
        title="Noch nicht verfügbar"
        description="Kennzahlen und Funktionen, die bewusst fehlen. Keine Fake-Werte."
      />
      <ul className="space-y-3">
        {UNAVAILABLE_METRICS.map((item) => (
          <li
            key={item.name}
            className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-raised)] px-5 py-4 shadow-[var(--shadow-soft)]"
          >
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium text-[var(--foreground)]">{item.name}</p>
              <StatusBadge tone="warning">Nicht verfügbar</StatusBadge>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
              {item.reason}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
