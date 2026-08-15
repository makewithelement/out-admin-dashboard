import { describe, expect, it } from "vitest";
import { NextRequest, NextResponse } from "next/server";
import {
  identityFromClaims,
  isStaleRefreshTokenError,
} from "@/lib/supabase/auth-errors";
import {
  describeAuthCookieScope,
  isSupabaseAuthCookieName,
  supabaseAuthStorageKey,
} from "@/lib/supabase/auth-cookies";
import { decideProxyAuth, decideStaleRefreshToken } from "@/lib/supabase/proxy-auth";
import {
  AUTH_CACHE_CONTROL,
  applyAuthCacheHeaders,
  clearSupabaseAuthCookies,
  finishAuthResponse,
} from "@/lib/supabase/proxy-response";

describe("isStaleRefreshTokenError", () => {
  it("detects refresh_token_not_found by code", () => {
    expect(
      isStaleRefreshTokenError({
        name: "AuthApiError",
        message: "Invalid Refresh Token: Refresh Token Not Found",
        status: 400,
        code: "refresh_token_not_found",
      }),
    ).toBe(true);
  });

  it("detects invalid refresh token by message", () => {
    expect(
      isStaleRefreshTokenError({
        message: "Invalid Refresh Token: Refresh Token Not Found",
      }),
    ).toBe(true);
  });

  it("ignores unrelated auth errors", () => {
    expect(
      isStaleRefreshTokenError({
        code: "invalid_credentials",
        message: "Invalid login credentials",
        status: 400,
      }),
    ).toBe(false);
    expect(isStaleRefreshTokenError(null)).toBe(false);
    expect(isStaleRefreshTokenError("boom")).toBe(false);
  });
});

describe("identityFromClaims", () => {
  it("reads sub and email from a verified JWT payload", () => {
    expect(
      identityFromClaims({
        sub: "user-1",
        email: "Ops@Out.app",
      }),
    ).toEqual({ userId: "user-1", email: "ops@out.app" });
  });

  it("rejects incomplete claims", () => {
    expect(identityFromClaims({ sub: "user-1" })).toBeNull();
    expect(identityFromClaims({ email: "a@b.c" })).toBeNull();
    expect(identityFromClaims(null)).toBeNull();
  });
});

describe("auth cookie names vs environments", () => {
  it("derives storage keys from the Supabase project ref", () => {
    expect(
      supabaseAuthStorageKey("https://abcd1234.supabase.co"),
    ).toBe("sb-abcd1234-auth-token");
  });

  it("uses different cookie names when localhost and production point at different projects", () => {
    const local = describeAuthCookieScope(
      "https://localref.supabase.co",
      "localhost",
    );
    const prod = describeAuthCookieScope(
      "https://prodref.supabase.co",
      "admin.app-out.de",
    );
    expect(local.storageKey).not.toBe(prod.storageKey);
    expect(local.appHost).not.toBe(prod.appHost);
  });

  it("keeps the same cookie name when both environments share one project", () => {
    const local = describeAuthCookieScope(
      "https://shared.supabase.co",
      "localhost",
    );
    const prod = describeAuthCookieScope(
      "https://shared.supabase.co",
      "admin.app-out.de",
    );
    expect(local.storageKey).toBe(prod.storageKey);
    expect(local.appHost).not.toBe(prod.appHost);
  });

  it("matches chunked and PKCE cookie names", () => {
    expect(isSupabaseAuthCookieName("sb-abcd-auth-token")).toBe(true);
    expect(isSupabaseAuthCookieName("sb-abcd-auth-token.0")).toBe(true);
    expect(isSupabaseAuthCookieName("sb-abcd-auth-token-code-verifier")).toBe(
      true,
    );
    expect(isSupabaseAuthCookieName("session")).toBe(false);
  });
});

describe("proxy routing does not loop", () => {
  it("sends anonymous dashboard traffic to login once", () => {
    expect(
      decideProxyAuth({
        pathname: "/dashboard",
        hasUser: false,
        isAdmin: false,
      }),
    ).toEqual({ action: "redirect_login", nextPath: "/dashboard" });
  });

  it("keeps anonymous and stale sessions on /login", () => {
    expect(
      decideProxyAuth({
        pathname: "/login",
        hasUser: false,
        isAdmin: false,
      }),
    ).toEqual({ action: "next" });
  });

  it("clears a burned refresh token without looping", () => {
    expect(decideStaleRefreshToken("/dashboard")).toBe("redirect_login");
    expect(decideStaleRefreshToken("/dashboard/users")).toBe("redirect_login");
    expect(decideStaleRefreshToken("/login")).toBe("next");
  });

  it("does not bounce non-admins between login and dashboard", () => {
    expect(
      decideProxyAuth({
        pathname: "/login",
        hasUser: true,
        isAdmin: false,
      }),
    ).toEqual({ action: "next" });
    expect(
      decideProxyAuth({
        pathname: "/dashboard",
        hasUser: true,
        isAdmin: false,
      }),
    ).toEqual({ action: "sign_out_access_denied" });
  });

  it("lets allowlisted admins through and skips login", () => {
    expect(
      decideProxyAuth({
        pathname: "/dashboard",
        hasUser: true,
        isAdmin: true,
      }),
    ).toEqual({ action: "next" });
    expect(
      decideProxyAuth({
        pathname: "/login",
        hasUser: true,
        isAdmin: true,
      }),
    ).toEqual({ action: "redirect_dashboard" });
  });
});

describe("proxy cookie copying", () => {
  it("copies Set-Cookie onto redirects so refreshed tokens are not dropped", () => {
    const request = new NextRequest("https://admin.app-out.de/login");
    const supabaseResponse = NextResponse.next({ request });
    supabaseResponse.cookies.set("sb-prodref-auth-token", "rotated-session", {
      path: "/",
      maxAge: 60 * 60 * 24,
      sameSite: "lax",
    });

    const redirect = finishAuthResponse(
      supabaseResponse,
      NextResponse.redirect("https://admin.app-out.de/dashboard"),
    );

    const setCookies = redirect.headers.getSetCookie();
    expect(setCookies.some((c) => c.includes("sb-prodref-auth-token="))).toBe(
      true,
    );
    expect(setCookies.some((c) => c.includes("rotated-session"))).toBe(true);
    expect(redirect.headers.get("Cache-Control")).toBe(AUTH_CACHE_CONTROL);
    expect(redirect.headers.get("location")).toBe(
      "https://admin.app-out.de/dashboard",
    );
  });

  it("expires auth cookies on the response when the refresh token is stale", () => {
    const request = new NextRequest("https://admin.app-out.de/dashboard", {
      headers: {
        cookie:
          "sb-prodref-auth-token=dead-refresh; sb-prodref-auth-token.0=chunk; other=keep",
      },
    });
    const response = NextResponse.redirect("https://admin.app-out.de/login");
    clearSupabaseAuthCookies(request, response);

    expect(request.cookies.get("sb-prodref-auth-token")?.value).toBe("");
    expect(request.cookies.get("other")?.value).toBe("keep");

    const setCookies = response.headers.getSetCookie().join("\n");
    expect(setCookies).toMatch(/sb-prodref-auth-token=/);
    expect(setCookies).toMatch(/Max-Age=0/i);
    expect(setCookies).not.toMatch(/other=/);
  });

  it("marks auth responses uncacheable", () => {
    const response = applyAuthCacheHeaders(NextResponse.next());
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    expect(response.headers.get("Pragma")).toBe("no-cache");
  });
});
