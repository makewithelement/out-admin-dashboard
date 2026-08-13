/**
 * Safe error messages for admin UI.
 * Never include secrets — these helpers run only on authenticated admin routes.
 */

export type AdminQueryErrorInfo = {
  message: string | null;
  code: string | null;
  details: string | null;
  hint: string | null;
  name: string | null;
};

export function extractAdminQueryError(error: unknown): AdminQueryErrorInfo {
  if (!error || typeof error !== "object") {
    return {
      message: typeof error === "string" ? error : null,
      code: null,
      details: null,
      hint: null,
      name: null,
    };
  }

  const err = error as Record<string, unknown>;
  const message =
    typeof err.message === "string"
      ? err.message
      : typeof (error as { message?: unknown }).message === "string"
        ? String((error as { message: string }).message)
        : null;

  return {
    message,
    code: typeof err.code === "string" ? err.code : null,
    details: typeof err.details === "string" ? err.details : null,
    hint: typeof err.hint === "string" ? err.hint : null,
    name: typeof err.name === "string" ? err.name : null,
  };
}

/** True when PostgREST/Postgres reports a missing relation/table. */
export function isMissingRelationError(error: unknown): boolean {
  const info = extractAdminQueryError(error);
  if (info.code === "PGRST205" || info.code === "42P01") return true;
  return /could not find the table|relation .* does not exist/i.test(
    info.message ?? "",
  );
}

export function logAdminQueryError(context: string, error: unknown): void {
  const info = extractAdminQueryError(error);
  console.error(`[admin-query] ${context}`, {
    message: info.message,
    code: info.code,
    details: info.details,
    hint: info.hint,
    name: info.name,
  });
}

export function toAdminErrorMessage(error: unknown, context: string): string {
  const base = `Daten konnten nicht geladen werden (${context}).`;
  const info = extractAdminQueryError(error);
  logAdminQueryError(context, error);

  if (!info.message && !info.code) {
    return `${base} Unbekannter Fehler.`;
  }

  if (isMissingRelationError(error)) {
    return `${base} Tabelle oder Relation fehlt — ggf. Migration noch nicht angewendet.`;
  }
  if (
    info.code === "42703" ||
    /column .* does not exist/i.test(info.message ?? "")
  ) {
    return `${base} Erwartete Spalte fehlt im Schema.`;
  }
  if (/permission denied|not authorized|rls|PGRST301/i.test(info.message ?? "") ||
      info.code === "PGRST301") {
    return `${base} Keine Berechtigung (Service Role / RLS prüfen).`;
  }

  return `${base} Bitte Server-Logs prüfen.`;
}
