/**
 * Auth error helpers. Never log tokens, cookies, or secrets.
 */

const STALE_REFRESH_CODES = new Set([
  "refresh_token_not_found",
  "invalid_refresh_token",
  "session_not_found",
]);

export function authErrorCode(error: unknown): string | null {
  if (!error || typeof error !== "object") return null;
  if (!("code" in error) || typeof error.code !== "string") return null;
  return error.code;
}

export function authErrorMessage(error: unknown): string | null {
  if (!error || typeof error !== "object") return null;
  if (!("message" in error) || typeof error.message !== "string") return null;
  return error.message;
}

/**
 * True when the Auth API rejected a missing, rotated, or already-used refresh
 * token. The stored session is unusable and must be cleared.
 */
export function isStaleRefreshTokenError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;

  const code = (authErrorCode(error) ?? "").toLowerCase();
  if (STALE_REFRESH_CODES.has(code)) return true;

  const message = (authErrorMessage(error) ?? "").toLowerCase();
  if (
    message.includes("refresh token not found") ||
    message.includes("invalid refresh token")
  ) {
    return true;
  }

  return false;
}

export function identityFromClaims(claims: unknown): {
  userId: string;
  email: string;
} | null {
  if (!claims || typeof claims !== "object") return null;

  const sub =
    "sub" in claims && typeof claims.sub === "string" ? claims.sub.trim() : "";
  const email =
    "email" in claims && typeof claims.email === "string"
      ? claims.email.trim().toLowerCase()
      : "";

  if (!sub || !email) return null;
  return { userId: sub, email };
}
