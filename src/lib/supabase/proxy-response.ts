import { NextResponse, type NextRequest } from "next/server";
import {
  AUTH_COOKIE_EXPIRE_OPTIONS,
  isSupabaseAuthCookieName,
} from "@/lib/supabase/auth-cookies";

export const AUTH_CACHE_CONTROL =
  "private, no-cache, no-store, must-revalidate, max-age=0";

export function applyAuthCacheHeaders(response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", AUTH_CACHE_CONTROL);
  response.headers.set("Expires", "0");
  response.headers.set("Pragma", "no-cache");
  return response;
}

/**
 * Copy Set-Cookie (with attributes) and auth cache headers onto a new
 * response. Redirects must not drop refreshed or expired session cookies.
 */
export function copyAuthResponseState(
  from: NextResponse,
  to: NextResponse,
): NextResponse {
  const setCookies =
    typeof from.headers.getSetCookie === "function"
      ? from.headers.getSetCookie()
      : [];

  if (setCookies.length > 0) {
    for (const cookie of setCookies) {
      to.headers.append("Set-Cookie", cookie);
    }
  } else {
    from.cookies.getAll().forEach((cookie) => {
      to.cookies.set(cookie.name, cookie.value);
    });
  }

  for (const header of ["Cache-Control", "Expires", "Pragma"] as const) {
    const value = from.headers.get(header);
    if (value) to.headers.set(header, value);
  }

  return to;
}

export function clearSupabaseAuthCookies(
  request: NextRequest,
  response: NextResponse,
): void {
  const names = new Set<string>();
  for (const cookie of request.cookies.getAll()) {
    if (isSupabaseAuthCookieName(cookie.name)) names.add(cookie.name);
  }
  for (const cookie of response.cookies.getAll()) {
    if (isSupabaseAuthCookieName(cookie.name)) names.add(cookie.name);
  }

  for (const name of names) {
    request.cookies.set(name, "");
    response.cookies.set(name, "", AUTH_COOKIE_EXPIRE_OPTIONS);
  }
}

export function finishAuthResponse(
  supabaseResponse: NextResponse,
  outgoing: NextResponse,
): NextResponse {
  copyAuthResponseState(supabaseResponse, outgoing);
  return applyAuthCacheHeaders(outgoing);
}
