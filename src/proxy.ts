import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  isEmailAllowlisted,
  parseAdminEmails,
} from "@/lib/admin/allowlist";
import { createProxyClient } from "@/lib/supabase/proxy";

/**
 * Next.js 16 Proxy (formerly Middleware).
 *
 * - not authenticated + /dashboard → /login
 * - authenticated + not admin + /dashboard → sign-out → /access-denied
 * - authenticated + admin + /login → /dashboard
 * - authenticated + admin + /dashboard → allow
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const { supabase, getResponse } = createProxyClient(request);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isDashboard = pathname.startsWith("/dashboard");
  const isLogin = pathname === "/login";
  const allowlist = parseAdminEmails(process.env.ADMIN_EMAILS);
  const isAdmin =
    Boolean(user?.email) &&
    allowlist.length > 0 &&
    isEmailAllowlisted(user?.email, allowlist);

  let decision = "next";

  if (isDashboard) {
    if (!user) {
      decision = "redirect_login";
      if (process.env.NODE_ENV === "development") {
        console.info("[Admin Proxy]", {
          pathname,
          hasUser: false,
          isAdmin: false,
          decision,
        });
      }
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.searchParams.set("next", pathname);
      return NextResponse.redirect(url);
    }

    if (!isAdmin) {
      decision = "redirect_access_denied";
      if (process.env.NODE_ENV === "development") {
        console.info("[Admin Proxy]", {
          pathname,
          hasUser: true,
          isAdmin: false,
          decision,
        });
      }
      await supabase.auth.signOut();
      const url = request.nextUrl.clone();
      url.pathname = "/access-denied";
      const denied = NextResponse.redirect(url);
      const refreshed = getResponse();
      refreshed.cookies.getAll().forEach((c) => {
        denied.cookies.set(c.name, c.value);
      });
      return denied;
    }

    decision = "allow_dashboard";
  } else if (isLogin && user && isAdmin) {
    decision = "redirect_dashboard";
    if (process.env.NODE_ENV === "development") {
      console.info("[Admin Proxy]", {
        pathname,
        hasUser: true,
        isAdmin: true,
        decision,
      });
    }
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    return NextResponse.redirect(url);
  }

  if (process.env.NODE_ENV === "development") {
    console.info("[Admin Proxy]", {
      pathname,
      hasUser: Boolean(user),
      isAdmin,
      decision,
    });
  }

  return getResponse();
}

export const config = {
  matcher: ["/dashboard/:path*", "/login"],
};
