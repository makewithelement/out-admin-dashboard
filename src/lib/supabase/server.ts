import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getPublicSupabaseEnv } from "@/lib/env/public";

/**
 * SSR Supabase client bound to the current request cookies.
 * Used for Auth session reads — not for cross-user aggregates.
 *
 * Token-refresh cache headers from @supabase/ssr cannot be written here
 * (Server Components). The Proxy applies them on every auth response.
 */
export async function createClient() {
  const cookieStore = await cookies();
  const { url, publishableKey } = getPublicSupabaseEnv();

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Called from a Server Component where cookies are read-only.
          // Proxy / Server Actions can still refresh the session.
        }
      },
    },
  });
}
