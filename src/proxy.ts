import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  isEmailAllowlisted,
  parseAdminEmails,
} from "@/lib/admin/allowlist";
import { decideProxyAuth, decideStaleRefreshToken } from "@/lib/supabase/proxy-auth";
import { createProxyClient } from "@/lib/supabase/proxy";
import {
  identityFromClaims,
  isStaleRefreshTokenError,
} from "@/lib/supabase/auth-errors";
import {
  applyAuthCacheHeaders,
  clearSupabaseAuthCookies,
  finishAuthResponse,
} from "@/lib/supabase/proxy-response";

function logProxy(payload: Record<string, unknown>) {
  if (process.env.NODE_ENV === "development") {
    console.info("[Admin Proxy]", payload);
  }
}

async function readProxyIdentity(
  supabase: ReturnType<typeof createProxyClient>["supabase"],
): Promise<{
  hasUser: boolean;
  email: string | null;
  stale: boolean;
}> {
  try {
    const { data, error } = await supabase.auth.getClaims();
    if (isStaleRefreshTokenError(error)) {
      return { hasUser: false, email: null, stale: true };
    }
    const identity = identityFromClaims(data?.claims);
    return {
      hasUser: Boolean(identity),
      email: identity?.email ?? null,
      stale: false,
    };
  } catch (error) {
    if (isStaleRefreshTokenError(error)) {
      return { hasUser: false, email: null, stale: true };
    }
    return { hasUser: false, email: null, stale: false };
  }
}

async function discardStaleSession(
  request: NextRequest,
  supabase: ReturnType<typeof createProxyClient>["supabase"],
  getResponse: () => NextResponse,
): Promise<NextResponse> {
  try {
    await supabase.auth.signOut({ scope: "local" });
  } catch {
    // Local sign-out can itself hit a dead refresh token. Cookies are
    // expired below either way.
  }
  const response = getResponse();
  clearSupabaseAuthCookies(request, response);
  return applyAuthCacheHeaders(response);
}

/**
 * Next.js 16 Proxy (formerly Middleware).
 *
 * - not authenticated + /dashboard → /login (cookies from this response)
 * - stale refresh token → clear auth cookies, then same routing as anonymous
 * - authenticated + not admin + /dashboard → sign-out → /access-denied
 * - authenticated + admin + /login → /dashboard
 * - authenticated + admin + /dashboard → allow
 *
 * Redirects always copy Set-Cookie from the Supabase response. Dropping those
 * cookies after a token rotation leaves the browser on a burned refresh token
 * (`refresh_token_not_found` on the next request).
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const { supabase, getResponse } = createProxyClient(request);

  const identity = await readProxyIdentity(supabase);

  if (identity.stale) {
    logProxy({ pathname, decision: "stale_refresh_token" });
    const cleared = await discardStaleSession(request, supabase, getResponse);
    if (decideStaleRefreshToken(pathname) === "redirect_login") {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.searchParams.set("next", pathname);
      return finishAuthResponse(cleared, NextResponse.redirect(url));
    }
    return cleared;
  }

  const allowlist = parseAdminEmails(process.env.ADMIN_EMAILS);
  const isAdmin =
    Boolean(identity.email) &&
    allowlist.length > 0 &&
    isEmailAllowlisted(identity.email, allowlist);

  const decision = decideProxyAuth({
    pathname,
    hasUser: identity.hasUser,
    isAdmin,
  });

  if (decision.action === "redirect_login") {
    logProxy({
      pathname,
      hasUser: false,
      isAdmin: false,
      decision: decision.action,
    });
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", decision.nextPath);
    return finishAuthResponse(getResponse(), NextResponse.redirect(url));
  }

  if (decision.action === "sign_out_access_denied") {
    logProxy({
      pathname,
      hasUser: true,
      isAdmin: false,
      decision: decision.action,
    });
    try {
      await supabase.auth.signOut();
    } catch {
      try {
        await supabase.auth.signOut({ scope: "local" });
      } catch {
        // Cookies are still copied / expired below.
      }
    }
    const url = request.nextUrl.clone();
    url.pathname = "/access-denied";
    return finishAuthResponse(getResponse(), NextResponse.redirect(url));
  }

  if (decision.action === "redirect_dashboard") {
    logProxy({
      pathname,
      hasUser: true,
      isAdmin: true,
      decision: decision.action,
    });
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    return finishAuthResponse(getResponse(), NextResponse.redirect(url));
  }

  logProxy({
    pathname,
    hasUser: identity.hasUser,
    isAdmin,
    decision: "next",
  });

  return applyAuthCacheHeaders(getResponse());
}

export const config = {
  matcher: ["/dashboard/:path*", "/login"],
};
