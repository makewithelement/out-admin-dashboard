import { createBrowserClient } from "@supabase/ssr";
import { getPublicSupabaseEnv } from "@/lib/env/public";

/**
 * Browser Supabase client for login / logout UI only.
 *
 * Session cookies are written by @supabase/ssr. Token refresh is owned by
 * the Next.js Proxy — autoRefreshToken is off so the browser does not race
 * the server on single-use refresh tokens.
 */
export function createClient() {
  const { url, publishableKey } = getPublicSupabaseEnv();
  return createBrowserClient(url, publishableKey, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
