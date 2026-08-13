import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { EmptyState } from "@/components/ui/EmptyState";
import { DataTable } from "@/components/ui/DaySeries";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { fetchSpecialTours } from "@/lib/queries/special-tours";

const DIFFICULTY_DE: Record<string, string> = {
  easy: "Leicht",
  moderate: "Mittel",
  challenging: "Anspruchsvoll",
};

export default async function SpecialToursPage() {
  const result = await fetchSpecialTours();

  return (
    <div>
      <PageHeader
        title="Besondere Touren"
        description="Nur Lesen — keine Bearbeitung, kein Upload, kein Veröffentlichen."
      />

      {result.status === "error" ? (
        <ErrorBanner message={result.message} />
      ) : null}

      {result.status === "empty" ? (
        <EmptyState message="Keine besonderen Touren vorhanden." />
      ) : null}

      {result.status !== "error" && result.data.length > 0 ? (
        <DataTable
          headers={[
            "Titel",
            "Status",
            "Premium",
            "Distanz",
            "Dauer",
            "Schwierigkeit",
            "Start",
            "GPX",
          ]}
        >
          {result.data.map((tour) => (
            <tr
              key={tour.id}
              className="hover:bg-[var(--surface-muted)]/40"
            >
              <td className="px-4 py-3 font-medium">{tour.title}</td>
              <td className="px-4 py-3">
                <StatusBadge tone={tour.isPublished ? "success" : "neutral"}>
                  {tour.isPublished ? "Veröffentlicht" : "Entwurf"}
                </StatusBadge>
              </td>
              <td className="px-4 py-3">
                <StatusBadge tone={tour.isPremium ? "accent" : "neutral"}>
                  {tour.isPremium ? "Ja" : "Nein"}
                </StatusBadge>
              </td>
              <td className="whitespace-nowrap px-4 py-3 tabular-nums">
                {tour.distanceKm.toFixed(1)} km
              </td>
              <td className="whitespace-nowrap px-4 py-3 tabular-nums">
                {tour.durationMinutes} min
              </td>
              <td className="px-4 py-3">
                {DIFFICULTY_DE[tour.difficulty] ?? tour.difficulty}
              </td>
              <td className="px-4 py-3">{tour.startName}</td>
              <td className="px-4 py-3">
                <StatusBadge tone={tour.hasGpxPath ? "success" : "warning"}>
                  {tour.hasGpxPath ? "Vorhanden" : "Fehlt"}
                </StatusBadge>
              </td>
            </tr>
          ))}
        </DataTable>
      ) : null}
    </div>
  );
}
