"use server";

import { redirect } from "next/navigation";
import {
  isEmailAllowlisted,
  parseAdminEmails,
} from "@/lib/admin/allowlist";
import { createClient } from "@/lib/supabase/server";

export type AdminAccessResult =
  | {
      ok: true;
      userId: string;
      email: string;
      redirectTo: "/dashboard";
    }
  | {
      ok: false;
      code:
        | "not_authenticated"
        | "not_admin"
        | "allowlist_empty"
        | "session_missing";
      message: string;
    };

/**
 * Authorization after a successful client-side Supabase password login.
 * Returns structured results only — never calls redirect().
 * Uses getUser() so JWT claims are validated server-side.
 */
export async function verifyAdminAccessAfterLogin(): Promise<AdminAccessResult> {
  const allowlist = parseAdminEmails(process.env.ADMIN_EMAILS);
  if (allowlist.length === 0) {
    console.info("[Admin Login]", {
      step: "admin_check",
      allowed: false,
      code: "allowlist_empty",
    });
    return {
      ok: false,
      code: "allowlist_empty",
      message:
        "Admin-Allowlist ist nicht konfiguriert. ADMIN_EMAILS in .env.local setzen.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    console.info("[Admin Login]", {
      step: "admin_check",
      allowed: false,
      code: "session_missing",
      hasUser: Boolean(user),
      errorMessage: error?.message ?? null,
    });
    return {
      ok: false,
      code: "session_missing",
      message:
        "Die Anmeldung war erfolgreich, aber die Session konnte nicht gespeichert werden.",
    };
  }

  const email = user.email?.trim().toLowerCase() ?? "";
  const allowed = isEmailAllowlisted(email, allowlist);

  console.info("[Admin Login]", {
    step: "admin_check",
    allowed,
    userId: user.id,
    hasEmail: Boolean(email),
  });

  if (!allowed) {
    await supabase.auth.signOut();
    return {
      ok: false,
      code: "not_admin",
      message:
        "Dieser Account ist nicht für das Admin Dashboard freigeschaltet.",
    };
  }

  return {
    ok: true,
    userId: user.id,
    email,
    redirectTo: "/dashboard",
  };
}

/**
 * Logout — redirect() is intentional and must stay outside any try/catch.
 */
export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
