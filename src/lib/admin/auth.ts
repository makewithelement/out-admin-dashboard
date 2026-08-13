import "server-only";

import { redirect } from "next/navigation";
import {
  assertAllowlistConfigured,
  isEmailAllowlisted,
  parseAdminEmails,
} from "@/lib/admin/allowlist";
import { createClient } from "@/lib/supabase/server";

export type AdminSession = {
  userId: string;
  email: string;
};

/**
 * Server-side guard for dashboard routes.
 * Verifies Supabase Auth session + ADMIN_EMAILS allowlist.
 * Never trust client-only checks for authorization.
 */
export async function requireAdmin(): Promise<AdminSession> {
  const allowlist = parseAdminEmails(process.env.ADMIN_EMAILS);
  assertAllowlistConfigured(allowlist);

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login");
  }

  const email = user.email ?? null;
  if (!isEmailAllowlisted(email, allowlist)) {
    await supabase.auth.signOut();
    redirect("/access-denied");
  }

  return {
    userId: user.id,
    email: email!.trim().toLowerCase(),
  };
}

/** Soft check used by login page (redirect away if already admin). */
export async function getAdminSessionOrNull(): Promise<AdminSession | null> {
  try {
    const allowlist = parseAdminEmails(process.env.ADMIN_EMAILS);
    if (allowlist.length === 0) return null;

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.email) return null;
    if (!isEmailAllowlisted(user.email, allowlist)) return null;

    return {
      userId: user.id,
      email: user.email.trim().toLowerCase(),
    };
  } catch {
    return null;
  }
}
