/**
 * Supabase SSR cookie naming.
 *
 * Default storage key: `sb-<project-ref>-auth-token`
 * Chunks: `sb-<project-ref>-auth-token.0`, `.1`, …
 * PKCE: `sb-<project-ref>-auth-token-code-verifier`, …
 *
 * Cookie *names* follow the Supabase project ref in NEXT_PUBLIC_SUPABASE_URL.
 * Cookie *visibility* follows the app host. localhost and admin.app-out.de
 * never share cookies. Different projects also produce different names.
 */

export function supabaseAuthStorageKey(supabaseUrl: string): string {
  const host = new URL(supabaseUrl).hostname;
  const projectRef = host.split(".")[0] || "unknown";
  return `sb-${projectRef}-auth-token`;
}

export function isSupabaseAuthCookieName(name: string): boolean {
  return name.startsWith("sb-") && name.includes("-auth-token");
}

export type AuthCookieScope = {
  storageKey: string;
  projectHost: string;
  appHost: string;
};

export function describeAuthCookieScope(
  supabaseUrl: string,
  appHost: string,
): AuthCookieScope {
  return {
    storageKey: supabaseAuthStorageKey(supabaseUrl),
    projectHost: new URL(supabaseUrl).hostname,
    appHost,
  };
}

/** Options that match @supabase/ssr DEFAULT_COOKIE_OPTIONS for expiry. */
export const AUTH_COOKIE_EXPIRE_OPTIONS = {
  path: "/",
  maxAge: 0,
  sameSite: "lax" as const,
  httpOnly: false,
};

/**
 * Drop leftover sb-*-auth-token* cookies in the browser without talking to
 * the Auth API (which would try to refresh a dead token).
 */
export function clearDocumentAuthCookies(): void {
  if (typeof document === "undefined") return;

  const parts = document.cookie.split(";");
  for (const part of parts) {
    const name = part.split("=")[0]?.trim();
    if (!name || !isSupabaseAuthCookieName(name)) continue;
    document.cookie = `${name}=; path=/; max-age=0; samesite=lax`;
  }
}
