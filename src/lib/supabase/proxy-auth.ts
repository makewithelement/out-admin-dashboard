/**
 * Pure proxy routing decisions. Kept free of Next/Supabase so redirect-loop
 * rules can be unit-tested.
 */

export type ProxyAuthDecision =
  | { action: "next" }
  | { action: "redirect_login"; nextPath: string }
  | { action: "redirect_dashboard" }
  | { action: "sign_out_access_denied" };

export function decideProxyAuth(input: {
  pathname: string;
  hasUser: boolean;
  isAdmin: boolean;
}): ProxyAuthDecision {
  const { pathname, hasUser, isAdmin } = input;
  const isDashboard = pathname.startsWith("/dashboard");
  const isLogin = pathname === "/login";

  if (isDashboard) {
    if (!hasUser) {
      return { action: "redirect_login", nextPath: pathname };
    }
    if (!isAdmin) {
      return { action: "sign_out_access_denied" };
    }
    return { action: "next" };
  }

  // Authenticated admins skip the login form. Anyone else (anonymous, stale
  // session, non-admin) stays on /login — never redirect /login → /login.
  if (isLogin && hasUser && isAdmin) {
    return { action: "redirect_dashboard" };
  }

  return { action: "next" };
}

/** Stale refresh tokens are treated as signed-out, without looping on /login. */
export function decideStaleRefreshToken(
  pathname: string,
): "redirect_login" | "next" {
  if (pathname.startsWith("/dashboard")) return "redirect_login";
  return "next";
}
