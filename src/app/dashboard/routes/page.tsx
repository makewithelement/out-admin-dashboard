import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatCard } from "@/components/ui/MetricCard";
import { SectionCard } from "@/components/ui/SectionCard";
import { DaySeries } from "@/components/ui/DaySeries";
import { InfoNote } from "@/components/ui/InfoNote";
import {
  formatDecimal,
  formatKmFromMeters,
  formatNumber,
} from "@/lib/format";
import { fetchRoutesAnalytics } from "@/lib/queries/routes";

export default async function RoutesPage() {
  const result = await fetchRoutesAnalytics();

  return (
    <div>
      <PageHeader
        title="Routen"
        description="Kennzahlen zu gespeicherten Routen — ohne Beauty-Score und ohne tägliche Generierungs-Events."
      />

      {result.status === "error" ? (
        <ErrorBanner message={result.message} />
      ) : null}

      {result.status === "empty" ? (
        <EmptyState message="Keine gespeicherten Routen vorhanden." />
      ) : null}

      {result.status === "ok" || result.status === "empty" ? (
        <>
          <div className="mb-6">
            <InfoNote>{result.data.generationNote}</InfoNote>
          </div>

          <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <StatCard
              label="Gespeicherte Routen"
              value={formatNumber(result.data.totalActive)}
              hint="Aktive Einträge"
            />
            <StatCard
              label="Gelöschte Routen"
              value={formatNumber(result.data.softDeleted)}
              hint="Soft-gelöscht"
            />
            <StatCard
              label="Ø geplante Distanz"
              value={formatKmFromMeters(result.data.avgPlannedDistanceMeters)}
              hint="Aus Routen-Metadaten"
            />
            <StatCard
              label="Ø Landschafts-Score"
              value={formatDecimal(result.data.avgSceneryScore, 1)}
            />
            <StatCard
              label="Ø Grünanteil"
              value={
                result.data.avgGreenPercentage == null
                  ? "Nicht verfügbar"
                  : `${formatDecimal(result.data.avgGreenPercentage, 1)} %`
              }
              unavailable={result.data.avgGreenPercentage == null}
            />
          </div>

          <SectionCard title="Gespeicherte Routen nach Tag">
            <DaySeries
              label={`Zeitzone ${result.data.timezone}`}
              dayKeys={result.data.dayKeys}
              values={result.data.savedByDay}
            />
          </SectionCard>
        </>
      ) : null}
    </div>
  );
}
