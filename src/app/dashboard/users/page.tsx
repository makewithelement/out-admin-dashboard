import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { EmptyState } from "@/components/ui/EmptyState";
import { InfoNote } from "@/components/ui/InfoNote";
import { DataTable, Pagination } from "@/components/ui/DaySeries";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDate, formatDateTime, formatNumber } from "@/lib/format";
import { fetchUsersPage } from "@/lib/queries/users";

type Props = {
  searchParams: Promise<{ page?: string }>;
};

function formatSavedRoutes(value: number | null): string {
  if (value == null) return "Nicht verfügbar";
  return formatNumber(value);
}

export default async function UsersPage({ searchParams }: Props) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const result = await fetchUsersPage(page, 25);

  return (
    <div>
      <PageHeader
        title="Nutzer"
        description="Datenschutzarme Übersicht — ohne E-Mails, Geburtsdaten, Gewichts- oder Standortdaten."
      />

      {result.status === "error" ? (
        <ErrorBanner message={result.message} />
      ) : null}

      {result.status !== "error" && !result.data.savedRoutesAvailable ? (
        <div className="mb-6">
          <InfoNote>
            {result.data.savedRoutesUnavailableReason ??
              "Gespeicherte Routen sind derzeit nicht verfügbar."}{" "}
            Walks und Profildaten werden weiterhin angezeigt.
          </InfoNote>
        </div>
      ) : null}

      {result.status !== "error" && result.data.total === 0 ? (
        <EmptyState message="Keine Nutzerprofile vorhanden." />
      ) : null}

      {result.status !== "error" && result.data.rows.length > 0 ? (
        <>
          <DataTable
            headers={[
              "User-ID",
              "Registriert",
              "Onboarding",
              "Walks",
              "Routen",
              "Letzter Walk",
              "Löschanfrage",
            ]}
          >
            {result.data.rows.map((row) => (
              <tr
                key={row.ownerId}
                className="hover:bg-[var(--surface-muted)]/40"
              >
                <td className="px-4 py-3 font-mono text-xs tabular-nums text-[var(--muted-strong)]">
                  {row.ownerIdShort}
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  {formatDate(row.registeredAt)}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge
                    tone={row.onboardingCompleted ? "success" : "warning"}
                  >
                    {row.onboardingCompleted ? "Abgeschlossen" : "Offen"}
                  </StatusBadge>
                </td>
                <td className="px-4 py-3 tabular-nums">{row.completedWalks}</td>
                <td className="px-4 py-3 tabular-nums text-[var(--muted)]">
                  {formatSavedRoutes(row.savedRoutes)}
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  {formatDateTime(row.lastCompletedWalkAt)}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge
                    tone={row.deletionRequested ? "danger" : "neutral"}
                  >
                    {row.deletionRequested ? "Aktiv" : "Nein"}
                  </StatusBadge>
                </td>
              </tr>
            ))}
          </DataTable>
          <Pagination
            page={result.data.page}
            pageSize={result.data.pageSize}
            total={result.data.total}
            basePath="/dashboard/users"
          />
        </>
      ) : null}
    </div>
  );
}
