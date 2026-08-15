import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getPublicSupabaseEnv } from "@/lib/env/public";

/**
 * Supabase client for Next.js Proxy (formerly Middleware).
 *
 * setAll writes refreshed (or cleared) cookies to:
 * 1. request.cookies — so Server Components see the new session
 * 2. response.cookies — so the browser replaces the old tokens
 *
 * Cache headers from @supabase/ssr are copied onto the response so CDNs
 * never cache Set-Cookie for a session.
 */
export function createProxyClient(request: NextRequest) {
  let response = NextResponse.next({ request });

  const { url, publishableKey } = getPublicSupabaseEnv();

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
        Object.entries(headers ?? {}).forEach(([key, value]) => {
          response.headers.set(key, value);
        });
      },
    },
  });

  return { supabase, getResponse: () => response };
}
