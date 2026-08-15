import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

describe("auth implementation contracts", () => {
  it("uses @supabase/ssr browser and server factories", () => {
    const client = read("lib/supabase/client.ts");
    const server = read("lib/supabase/server.ts");
    const proxy = read("lib/supabase/proxy.ts");
    expect(client).toContain('from "@supabase/ssr"');
    expect(client).toContain("createBrowserClient");
    expect(client).toContain("autoRefreshToken: false");
    expect(server).toContain("createServerClient");
    expect(server).toContain("setAll(cookiesToSet)");
    expect(proxy).toContain("request.cookies.set");
    expect(proxy).toContain("response.cookies.set");
    expect(proxy).toContain("headers ?? {}");
  });

  it("protects routes with getClaims/getUser, not getSession user data", () => {
    const proxy = read("proxy.ts");
    const auth = read("lib/admin/auth.ts");
    const actions = read("lib/admin/actions.ts");
    expect(proxy).toContain("getClaims()");
    expect(proxy).not.toContain("getSession(");
    expect(proxy).not.toContain("refreshSession(");
    expect(auth).toContain("getClaims()");
    expect(auth).not.toContain("getSession(");
    expect(actions).toContain("getUser()");
    expect(actions).not.toContain("getSession(");
    expect(actions).not.toContain("refreshSession(");
  });

  it("handles refresh_token_not_found and copies cookies on redirects", () => {
    const proxy = read("proxy.ts");
    expect(proxy).toContain("isStaleRefreshTokenError");
    expect(proxy).toContain("clearSupabaseAuthCookies");
    expect(proxy).toContain("finishAuthResponse");
    expect(proxy).toContain('scope: "local"');
  });

  it("does not cache auth routes", () => {
    const login = read("app/login/page.tsx");
    const dashboard = read("app/dashboard/layout.tsx");
    const config = fs.readFileSync(
      path.resolve(root, "../next.config.ts"),
      "utf8",
    );
    expect(login).toContain('dynamic = "force-dynamic"');
    expect(dashboard).toContain('dynamic = "force-dynamic"');
    expect(config).toContain("no-store");
    expect(config).toContain("/login");
    expect(config).toContain("/dashboard/:path*");
  });
});
