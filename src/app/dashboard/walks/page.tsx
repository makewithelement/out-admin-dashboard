import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatCard } from "@/components/ui/MetricCard";
import { SectionCard } from "@/components/ui/SectionCard";
import { DaySeries } from "@/components/ui/DaySeries";
import { InfoNote } from "@/components/ui/InfoNote";
import { MOOD_LABEL_DE, type MoodRaw } from "@/lib/admin/mood";
import {
  formatDecimal,
  formatDuration,
  formatKmFromMeters,
  formatNumber,
} from "@/lib/format";
import { fetchWalksAnalytics } from "@/lib/queries/walks";

export default async function WalksPage() {
  const result = await fetchWalksAnalytics();

  return (
    <div>
      <PageHeader
        title="Walks"
        description="Aggregierte Walk-Daten — ohne GPS-Tracks, Karten oder private Notizen."
      />

      {result.status === "error" ? (
        <ErrorBanner message={result.message} />
      ) : null}

      {result.status === "empty" ? (
        <EmptyState message="Keine Walk-Aktivitäten vorhanden." />
      ) : null}

      {result.status === "ok" || result.status === "empty" ? (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Ø Distanz"
              value={formatKmFromMeters(result.data.avgDistanceMeters)}
              hint="Nur abgeschlossene Walks"
            />
            <StatCard
              label="Ø Dauer"
              value={formatDuration(result.data.avgDurationSeconds)}
              hint="Nur abgeschlossene Walks"
            />
            <StatCard
              label="Ø Landschafts-Score"
              value={formatDecimal(result.data.avgSceneryScore, 1)}
              hint="Leere Werte werden ignoriert"
            />
            <StatCard
              label="Walks gesamt"
              value={formatNumber(
                result.data.statusDistribution.completed +
                  result.data.statusDistribution.cancelled +
                  result.data.statusDistribution.interrupted,
              )}
              hint="Alle Status"
            />
          </div>

          <div className="mb-6 grid gap-6 lg:grid-cols-2">
            <SectionCard title="Abgeschlossene Walks nach Tag">
              <DaySeries
                label={`Zeitzone ${result.data.timezone}`}
                dayKeys={result.data.dayKeys}
                values={result.data.completedByDay}
              />
            </SectionCard>

            <SectionCard title="Status-Verteilung">
              <ul className="space-y-3 text-sm">
                {(
                  [
                    ["Abgeschlossen", result.data.statusDistribution.completed],
                    ["Abgebrochen", result.data.statusDistribution.cancelled],
                    [
                      "Unterbrochen",
                      result.data.statusDistribution.interrupted,
                    ],
                  ] as const
                ).map(([label, value]) => (
                  <li
                    key={label}
                    className="flex items-center justify-between rounded-[var(--radius-sm)] bg-[var(--surface-muted)] px-3 py-2"
                  >
                    <span>{label}</span>
                    <span className="tabular-nums font-medium">{value}</span>
                  </li>
                ))}
              </ul>
            </SectionCard>
          </div>

          <SectionCard
            title="Feeling-Verteilung"
            description="Nur abgeschlossene Walks, ohne Freitexte."
          >
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {(Object.keys(result.data.feelingDistribution) as MoodRaw[]).map(
                (key) => (
                  <li
                    key={key}
                    className="flex flex-col rounded-[var(--radius-sm)] bg-[var(--surface-muted)] px-3 py-3"
                  >
                    <span className="text-xs text-[var(--muted)]">
                      {MOOD_LABEL_DE[key]}
                    </span>
                    <span className="mt-1 text-xl font-semibold tabular-nums">
                      {result.data.feelingDistribution[key] ?? 0}
                    </span>
                  </li>
                ),
              )}
            </ul>
            <div className="mt-4">
              <InfoNote>
                Feeling-Skala: Nicht gut = 1 … Sehr gut = 5. Ungültige oder
                leere Werte werden ignoriert.
              </InfoNote>
            </div>
          </SectionCard>
        </>
      ) : null}
    </div>
  );
}
