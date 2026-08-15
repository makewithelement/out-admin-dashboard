"use server";

import { redirect } from "next/navigation";
import {
  isEmailAllowlisted,
  parseAdminEmails,
} from "@/lib/admin/allowlist";
import { isStaleRefreshTokenError } from "@/lib/supabase/auth-errors";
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
  let user: { id: string; email?: string | null } | null = null;
  let error: { message?: string; code?: string } | null = null;

  try {
    const result = await supabase.auth.getUser();
    user = result.data.user;
    error = result.error;
  } catch (thrown) {
    if (isStaleRefreshTokenError(thrown)) {
      try {
        await supabase.auth.signOut({ scope: "local" });
      } catch {
        // ignore
      }
      return {
        ok: false,
        code: "session_missing",
        message:
          "Die Anmeldung war erfolgreich, aber die Session konnte nicht gespeichert werden.",
      };
    }
    throw thrown;
  }

  if (isStaleRefreshTokenError(error)) {
    try {
      await supabase.auth.signOut({ scope: "local" });
    } catch {
      // ignore
    }
    return {
      ok: false,
      code: "session_missing",
      message:
        "Die Anmeldung war erfolgreich, aber die Session konnte nicht gespeichert werden.",
    };
  }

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
    try {
      await supabase.auth.signOut();
    } catch {
      try {
        await supabase.auth.signOut({ scope: "local" });
      } catch {
        // ignore
      }
    }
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
  try {
    await supabase.auth.signOut();
  } catch {
    try {
      await supabase.auth.signOut({ scope: "local" });
    } catch {
      // Still send the user to login even if cookie writes fail.
    }
  }
  redirect("/login");
}
