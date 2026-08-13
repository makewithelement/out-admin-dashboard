/**
 * Phase-1 admin allowlist helpers.
 * Pure functions — safe to unit-test without Next/Supabase.
 */

export function parseAdminEmails(raw: string | undefined | null): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isEmailAllowlisted(
  email: string | null | undefined,
  allowlist: string[],
): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  return allowlist.includes(normalized);
}

export function assertAllowlistConfigured(allowlist: string[]): void {
  if (allowlist.length === 0) {
    throw new Error(
      "ADMIN_EMAILS is empty. Configure at least one admin email before granting dashboard access.",
    );
  }
}
