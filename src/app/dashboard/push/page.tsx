import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/MetricCard";
import { SectionCard } from "@/components/ui/SectionCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { InfoNote } from "@/components/ui/InfoNote";
import { DataTable } from "@/components/ui/DaySeries";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PushTestForm } from "@/components/push/PushTestForm";
import { formatDateTime, formatNumber } from "@/lib/format";
import { fetchPushPageData } from "@/lib/push/queries";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function PushPage() {
  const data = await fetchPushPageData();

  return (
    <div>
      <PageHeader
        title="Push-Nachrichten"
        description="Sicheres Test-MVP: Status, registrierte Geräte und einzelner Testversand an APNs. Keine Massen-Kampagnen."
      />

      {!data.tablesAvailable ? (
        <div className="mb-6">
          <InfoNote>
            {data.tablesUnavailableReason ??
              "Push-Tabellen sind noch nicht verfügbar."}{" "}
            Solange die Migration fehlt, können keine Geräte angezeigt werden.
          </InfoNote>
        </div>
      ) : null}

      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="APNs konfiguriert"
          value={data.apns.configured ? "Ja" : "Nein"}
          unavailable={!data.apns.configured}
          hint="Key-ID, Team-ID und .p8 serverseitig"
        />
        <StatCard label="Bundle-ID" value={data.apns.bundleId} />
        <StatCard
          label="Umgebung"
          value={
            data.apns.environment === "production" ? "Produktion" : "Sandbox"
          }
        />
        <StatCard
          label="Aktive Geräte"
          value={
            data.tablesAvailable
              ? formatNumber(data.activeDeviceCount)
              : "Nicht verfügbar"
          }
          unavailable={!data.tablesAvailable}
        />
        <StatCard
          label="Zuletzt registriert"
          value={
            data.lastRegisteredAt
              ? formatDateTime(data.lastRegisteredAt)
              : "—"
          }
        />
        <StatCard
          label="Letzter Versand"
          value={
            data.lastDelivery
              ? data.lastDelivery.status === "dry_run"
                ? "Testlauf"
                : data.lastDelivery.status === "sent"
                  ? "Gesendet"
                  : "Fehlgeschlagen"
              : "—"
          }
          hint={
            data.lastDelivery
              ? [
                  formatDateTime(data.lastDelivery.sentAt),
                  data.lastDelivery.apnsStatus != null
                    ? `HTTP ${data.lastDelivery.apnsStatus}`
                    : null,
                  data.lastDelivery.apnsReason,
                ]
                  .filter(Boolean)
                  .join(" · ")
              : "Noch kein Versuch"
          }
        />
      </div>

      <div className="mb-8">
        <SectionCard
          title="Testgeräte"
          description="Tokens nur maskiert. Vollständige Tokens bleiben serverseitig."
        >
          {!data.tablesAvailable ? (
            <EmptyState message="Keine Gerätetabelle verfügbar." />
          ) : data.devices.length === 0 ? (
            <EmptyState
              title="Keine Geräte registriert"
              message="Sobald die iOS-App ein APNs-Token an Supabase synchronisiert, erscheint es hier."
            />
          ) : (
            <DataTable
              headers={[
                "Gerät / Token",
                "Nutzer",
                "Umgebung",
                "App-Version",
                "Zuletzt gesehen",
                "Aktiv",
              ]}
            >
              {data.devices.map((d) => (
                <tr key={d.id} className="hover:bg-[var(--surface-muted)]/40">
                  <td className="px-4 py-3">
                    <div className="text-sm font-medium">
                      {d.deviceName || "iPhone"}
                    </div>
                    <div className="font-mono text-xs text-[var(--muted)]">
                      {d.tokenMasked}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">
                    {d.userIdShort}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      tone={
                        d.environment === "production" ? "accent" : "neutral"
                      }
                    >
                      {d.environment}
                    </StatusBadge>
                  </td>
                  <td className="px-4 py-3 text-[var(--muted)]">
                    {d.appVersion || "—"}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {formatDateTime(d.lastSeenAt)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge tone={d.isActive ? "success" : "danger"}>
                      {d.isActive ? "Aktiv" : "Inaktiv"}
                    </StatusBadge>
                  </td>
                </tr>
              ))}
            </DataTable>
          )}
        </SectionCard>
      </div>

      <SectionCard
        title="Test-Push senden"
        description="Ein Gerät, eine Nachricht. Keine Massen-Pushes."
      >
        <PushTestForm
          devices={data.devices}
          apnsConfigured={data.apns.configured}
        />
      </SectionCard>
    </div>
  );
}
