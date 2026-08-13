"use client";

import { useMemo, useState, useTransition } from "react";
import { sendTestPushAction } from "@/lib/push/actions";
import type { PushDeviceRow } from "@/lib/push/queries";
import { StatusBadge } from "@/components/ui/StatusBadge";

export function PushTestForm({
  devices,
  apnsConfigured,
}: {
  devices: PushDeviceRow[];
  apnsConfigured: boolean;
}) {
  const active = useMemo(
    () => devices.filter((d) => d.isActive),
    [devices],
  );
  const [deviceId, setDeviceId] = useState(active[0]?.id ?? "");
  const [title, setTitle] = useState("OUT.");
  const [body, setBody] = useState(
    "Deine Testbenachrichtigung ist angekommen.",
  );
  const [deepLink, setDeepLink] = useState("");
  const [result, setResult] = useState<{
    tone: "success" | "warning" | "danger";
    message: string;
    detail?: string;
    payload?: string;
  } | null>(null);
  const [pending, startTransition] = useTransition();

  const disabled = active.length === 0 || pending;

  function run(dryRun: boolean) {
    if (!deviceId) {
      setResult({
        tone: "danger",
        message: "Bitte ein aktives Gerät auswählen.",
      });
      return;
    }
    startTransition(async () => {
      setResult(null);
      const res = await sendTestPushAction({
        deviceId,
        title,
        body,
        deepLink: deepLink || undefined,
        dryRun,
      });
      if (!res.ok) {
        setResult({
          tone: "danger",
          message: res.message,
          detail: [
            res.apnsStatus != null ? `APNs-Status: ${res.apnsStatus}` : null,
            res.apnsReason ? `Grund: ${res.apnsReason}` : null,
          ]
            .filter(Boolean)
            .join(" · "),
        });
        return;
      }
      setResult({
        tone: res.mode === "dry_run" ? "warning" : "success",
        message: res.message,
        detail: [
          `Zeitpunkt: ${new Date(res.sentAt).toLocaleString("de-DE")}`,
          res.apnsStatus != null ? `APNs-Status: ${res.apnsStatus}` : null,
        ]
          .filter(Boolean)
          .join(" · "),
        payload: res.payload ? JSON.stringify(res.payload, null, 2) : undefined,
      });
    });
  }

  return (
    <div className="space-y-4">
      {!apnsConfigured ? (
        <p className="text-sm text-[var(--warning)]">
          APNs ist nicht konfiguriert. Echter Versand ist blockiert — Testlauf
          (Dry Run) bleibt möglich.
        </p>
      ) : null}

      {active.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">
          Keine aktiven Testgeräte. Sende-Funktion ist deaktiviert.
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="font-medium text-[var(--foreground)]">Zielgerät</span>
          <select
            value={deviceId}
            onChange={(e) => setDeviceId(e.target.value)}
            disabled={disabled}
            className="mt-1.5 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
          >
            {active.map((d) => (
              <option key={d.id} value={d.id}>
                {d.deviceName || d.tokenMasked} · {d.environment} · {d.userIdShort}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="font-medium text-[var(--foreground)]">Titel</span>
          <input
            value={title}
            maxLength={80}
            onChange={(e) => setTitle(e.target.value)}
            disabled={pending}
            className="mt-1.5 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
          />
        </label>
      </div>

      <label className="block text-sm">
        <span className="font-medium text-[var(--foreground)]">Nachricht</span>
        <textarea
          value={body}
          maxLength={300}
          rows={3}
          onChange={(e) => setBody(e.target.value)}
          disabled={pending}
          className="mt-1.5 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
        />
      </label>

      <label className="block text-sm">
        <span className="font-medium text-[var(--foreground)]">
          Deep Link (optional)
        </span>
        <input
          value={deepLink}
          maxLength={200}
          placeholder="out://home"
          onChange={(e) => setDeepLink(e.target.value)}
          disabled={pending}
          className="mt-1.5 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
        />
      </label>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={disabled}
          onClick={() => run(true)}
          className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-raised)] px-4 py-2.5 text-sm font-medium text-[var(--foreground)] hover:bg-[var(--surface-muted)] disabled:opacity-50"
        >
          {pending ? "Bitte warten…" : "Testlauf (nicht senden)"}
        </button>
        <button
          type="button"
          disabled={disabled || !apnsConfigured}
          onClick={() => run(false)}
          className="rounded-[var(--radius-sm)] bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
        >
          {pending ? "Sende…" : "Test-Push senden"}
        </button>
      </div>

      {result ? (
        <div
          className={`rounded-[var(--radius-sm)] border px-4 py-3 text-sm ${
            result.tone === "success"
              ? "border-[var(--success)]/30 bg-[var(--success-bg)] text-[var(--success)]"
              : result.tone === "warning"
                ? "border-[var(--warning)]/30 bg-[var(--warning-bg)] text-[var(--warning)]"
                : "border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger)]"
          }`}
          role="status"
        >
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              tone={
                result.tone === "success"
                  ? "success"
                  : result.tone === "warning"
                    ? "warning"
                    : "danger"
              }
            >
              {result.tone === "warning"
                ? "Testlauf – nicht gesendet"
                : result.tone === "success"
                  ? "Erfolgreich"
                  : "Fehlgeschlagen"}
            </StatusBadge>
            <span className="font-medium">{result.message}</span>
          </div>
          {result.detail ? (
            <p className="mt-2 opacity-90">{result.detail}</p>
          ) : null}
          {result.payload ? (
            <pre className="mt-3 overflow-x-auto rounded bg-[var(--surface)] p-3 text-xs text-[var(--foreground)]">
              {result.payload}
            </pre>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
