import { Suspense } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/MetricCard";
import { SectionCard } from "@/components/ui/SectionCard";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { InfoNote } from "@/components/ui/InfoNote";
import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { DaySeries } from "@/components/ui/DaySeries";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDecimal, formatNumber } from "@/lib/format";
import { fetchOverviewMetrics } from "@/lib/queries/overview";
import { fetchWalksAnalytics } from "@/lib/queries/walks";
import { fetchSpecialTours } from "@/lib/queries/special-tours";
import { UNAVAILABLE_METRICS } from "@/lib/queries/unavailable";

async function DashboardContent() {
  const [overview, walks, tours] = await Promise.all([
    fetchOverviewMetrics(),
    fetchWalksAnalytics(),
    fetchSpecialTours(),
  ]);

  if (overview.status === "error") {
    return <ErrorBanner message={overview.message} />;
  }

  const m = overview.data;
  const updatedAt = new Intl.DateTimeFormat("de-DE", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date());

  const systemHints = UNAVAILABLE_METRICS.slice(0, 4);
  const recentTours =
    tours.status === "ok" || tours.status === "empty"
      ? tours.data.slice(0, 5)
      : [];

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Ruhiger Überblick über Nutzung und Inhalte von OUT. — nur vorhandene Live-Daten."
        meta={<>Letzte Aktualisierung: {updatedAt} · Zeitzone {m.timezone}</>}
      />

      {overview.status === "empty" ? (
        <div className="mb-6">
          <InfoNote>
            Noch keine Daten vorhanden. Kennzahlen zeigen 0 bzw. „Nicht
            verfügbar“, keine Platzhalterwerte.
          </InfoNote>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Nutzer gesamt"
          value={formatNumber(m.totalUsers)}
          hint="Registrierte Profile"
        />
        <StatCard
          label="Neue Nutzer heute"
          value={formatNumber(m.newUsersToday)}
          hint={`Auch 7 Tage: ${formatNumber(m.newUsersLast7Days)}`}
        />
        <StatCard
          label="Walks heute"
          value={formatNumber(m.completedWalksToday)}
          hint={`7 Tage: ${formatNumber(m.completedWalksLast7Days)}`}
        />
        <StatCard
          label="Gespeicherte Routen"
          value={
            m.savedRoutesTotal == null
              ? "Nicht verfügbar"
              : formatNumber(m.savedRoutesTotal)
          }
          unavailable={m.savedRoutesTotal == null}
          hint={
            m.savedRoutesTotal == null
              ? "Datenquelle noch nicht live"
              : "Aktive gespeicherte Routen"
          }
        />
        <StatCard
          label="Premium-Nutzer"
          value="Nicht verfügbar"
          unavailable
          hint="Noch kein Abonnement-Spiegel"
        />
        <StatCard
          label="Offene Systemlücken"
          value={formatNumber(UNAVAILABLE_METRICS.length)}
          hint="Einträge unter „Noch nicht verfügbar“"
        />
        <StatCard
          label="Veröffentlichte Touren"
          value={formatNumber(m.publishedSpecialTours)}
          hint="Besondere Touren online"
        />
        <StatCard
          label="Ø Landschafts-Score"
          value={formatDecimal(m.avgSceneryScore, 1)}
          hint="Aus abgeschlossenen Walks"
        />
        <StatCard
          label="Ø Walk-Feeling"
          value={formatDecimal(m.avgWalkFeeling, 2)}
          hint="Skala 1–5 aus gültigen Angaben"
        />
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        <SectionCard
          title="Aktivität der letzten 7 Tage"
          description="Abgeschlossene Walks je Tag — nur echte Daten."
        >
          {walks.status === "error" ? (
            <ErrorBanner message={walks.message} />
          ) : (
            <DaySeries
              label="Walks"
              dayKeys={walks.data.dayKeys}
              values={walks.data.completedByDay}
            />
          )}
        </SectionCard>

        <SectionCard
          title="Systemhinweise"
          description="Bekannte Lücken ohne Fake-Kennzahlen."
        >
          <ul className="space-y-3">
            {systemHints.map((item) => (
              <li
                key={item.name}
                className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-3 py-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-medium text-[var(--foreground)]">
                    {item.name}
                  </p>
                  <StatusBadge tone="warning">Offen</StatusBadge>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
                  {item.reason}
                </p>
              </li>
            ))}
          </ul>
          <Link
            href="/dashboard/unavailable"
            className="mt-4 inline-block text-sm font-medium text-[var(--accent)] hover:underline"
          >
            Alle offenen Punkte ansehen
          </Link>
        </SectionCard>
      </div>

      <div className="mt-6">
        <SectionCard
          title="Besondere Touren"
          description="Aktuelle Einträge aus dem Katalog — nur Lesen."
        >
          {tours.status === "error" ? (
            <ErrorBanner message={tours.message} />
          ) : recentTours.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">
              Noch keine besonderen Touren vorhanden.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--border)]">
              {recentTours.map((tour) => (
                <li
                  key={tour.id}
                  className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-medium text-[var(--foreground)]">
                      {tour.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--muted)]">
                      {tour.startName} · {tour.distanceKm.toFixed(1)} km ·{" "}
                      {tour.durationMinutes} min
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <StatusBadge
                      tone={tour.isPublished ? "success" : "neutral"}
                    >
                      {tour.isPublished ? "Veröffentlicht" : "Entwurf"}
                    </StatusBadge>
                    {tour.isPremium ? (
                      <StatusBadge tone="accent">Premium</StatusBadge>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <Link
            href="/dashboard/special-tours"
            className="mt-4 inline-block text-sm font-medium text-[var(--accent)] hover:underline"
          >
            Alle Touren ansehen
          </Link>
        </SectionCard>
      </div>
    </>
  );
}

export default function OverviewPage() {
  return (
    <div>
      <Suspense fallback={<LoadingSkeleton rows={4} />}>
        <DashboardContent />
      </Suspense>
    </div>
  );
}
