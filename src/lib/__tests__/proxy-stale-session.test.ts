import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";

const getClaims = vi.fn();
const signOut = vi.fn();

vi.mock("@/lib/supabase/proxy", () => ({
  createProxyClient: (request: NextRequest) => {
    const response = NextResponse.next({ request });
    return {
      supabase: {
        auth: {
          getClaims,
          signOut,
        },
      },
      getResponse: () => response,
    };
  },
}));

describe("proxy stale refresh token", () => {
  beforeEach(() => {
    getClaims.mockReset();
    signOut.mockReset();
    signOut.mockResolvedValue({ error: null });
    process.env.ADMIN_EMAILS = "ops@out.app";
  });

  it("redirects /dashboard to /login, expires cookies, and does not loop on /login", async () => {
    getClaims.mockResolvedValue({
      data: null,
      error: {
        name: "AuthApiError",
        message: "Invalid Refresh Token: Refresh Token Not Found",
        status: 400,
        code: "refresh_token_not_found",
      },
    });

    const { proxy } = await import("@/proxy");

    const dashboard = await proxy(
      new NextRequest("https://admin.app-out.de/dashboard", {
        headers: { cookie: "sb-prodref-auth-token=dead-refresh" },
      }),
    );

    expect(dashboard.status).toBe(307);
    expect(dashboard.headers.get("location")).toBe(
      "https://admin.app-out.de/login?next=%2Fdashboard",
    );
    expect(signOut).toHaveBeenCalledWith({ scope: "local" });
    const expired = dashboard.headers.getSetCookie().join("\n");
    expect(expired).toMatch(/sb-prodref-auth-token=/);
    expect(expired).toMatch(/Max-Age=0/i);
    expect(dashboard.headers.get("Cache-Control")).toContain("no-store");

    const login = await proxy(
      new NextRequest("https://admin.app-out.de/login", {
        headers: { cookie: "sb-prodref-auth-token=dead-refresh" },
      }),
    );

    expect(login.status).toBe(200);
    expect(login.headers.get("location")).toBeNull();
    expect(login.headers.get("Cache-Control")).toContain("no-store");
  });

  it("lets a fresh browser without cookies reach /login", async () => {
    getClaims.mockResolvedValue({ data: null, error: null });
    const { proxy } = await import("@/proxy");

    const login = await proxy(
      new NextRequest("https://admin.app-out.de/login"),
    );
    expect(login.status).toBe(200);

    const dashboard = await proxy(
      new NextRequest("https://admin.app-out.de/dashboard"),
    );
    expect(dashboard.status).toBe(307);
    expect(dashboard.headers.get("location")).toContain("/login");
  });

  it("sends an allowlisted admin from /login to /dashboard with copied cookies", async () => {
    getClaims.mockResolvedValue({
      data: {
        claims: { sub: "user-1", email: "ops@out.app" },
      },
      error: null,
    });
    const { proxy } = await import("@/proxy");

    const login = await proxy(
      new NextRequest("https://admin.app-out.de/login", {
        headers: { cookie: "sb-prodref-auth-token=valid" },
      }),
    );

    expect(login.status).toBe(307);
    expect(login.headers.get("location")).toBe(
      "https://admin.app-out.de/dashboard",
    );
  });
});
