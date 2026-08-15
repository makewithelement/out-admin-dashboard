import "server-only";

import { redirect } from "next/navigation";
import {
  assertAllowlistConfigured,
  isEmailAllowlisted,
  parseAdminEmails,
} from "@/lib/admin/allowlist";
import {
  identityFromClaims,
  isStaleRefreshTokenError,
} from "@/lib/supabase/auth-errors";
import { createClient } from "@/lib/supabase/server";

export type AdminSession = {
  userId: string;
  email: string;
};

async function readVerifiedAdminIdentity() {
  const supabase = await createClient();
  try {
    const { data, error } = await supabase.auth.getClaims();
    if (isStaleRefreshTokenError(error)) {
      try {
        await supabase.auth.signOut({ scope: "local" });
      } catch {
        // Cookie write may fail in a Server Component; Proxy clears next hop.
      }
      return { supabase, identity: null as AdminSession | null };
    }
    return { supabase, identity: identityFromClaims(data?.claims) };
  } catch (error) {
    if (isStaleRefreshTokenError(error)) {
      try {
        await supabase.auth.signOut({ scope: "local" });
      } catch {
        // ignore
      }
    }
    return { supabase, identity: null as AdminSession | null };
  }
}

/**
 * Server-side guard for dashboard routes.
 * Verifies JWT claims (signature) + ADMIN_EMAILS allowlist.
 * Never trust client-only checks or unverified session user objects.
 */
export async function requireAdmin(): Promise<AdminSession> {
  const allowlist = parseAdminEmails(process.env.ADMIN_EMAILS);
  assertAllowlistConfigured(allowlist);

  const { supabase, identity } = await readVerifiedAdminIdentity();
  if (!identity) {
    redirect("/login");
  }

  if (!isEmailAllowlisted(identity.email, allowlist)) {
    try {
      await supabase.auth.signOut({ scope: "local" });
    } catch {
      // ignore
    }
    redirect("/access-denied");
  }

  return identity;
}

/** Soft check used by login page (redirect away if already admin). */
export async function getAdminSessionOrNull(): Promise<AdminSession | null> {
  try {
    const allowlist = parseAdminEmails(process.env.ADMIN_EMAILS);
    if (allowlist.length === 0) return null;

    const { identity } = await readVerifiedAdminIdentity();
    if (!identity) return null;
    if (!isEmailAllowlisted(identity.email, allowlist)) return null;
    return identity;
  } catch {
    return null;
  }
}
