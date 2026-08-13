import "server-only";

import { createClient } from "@supabase/supabase-js";
import { getPublicSupabaseEnv } from "@/lib/env/public";
import { getServiceRoleKey } from "@/lib/env/server";

/**
 * Admin client with the service role key.
 * Use only in Server Components, Server Actions, or Route Handlers.
 * Never import this module from Client Components.
 */
export function createAdminClient() {
  const { url } = getPublicSupabaseEnv();
  return createClient(url, getServiceRoleKey(), {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
