"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { verifyAdminAccessAfterLogin } from "@/lib/admin/actions";
import { clearDocumentAuthCookies } from "@/lib/supabase/auth-cookies";
import { createClient } from "@/lib/supabase/client";

function mapSignInError(error: {
  message?: string;
  status?: number;
  code?: string;
  name?: string;
}): string {
  const message = (error.message ?? "").toLowerCase();
  const status = error.status;
  const code = (error.code ?? "").toLowerCase();

  if (
    status === 400 ||
    code === "invalid_credentials" ||
    message.includes("invalid login credentials") ||
    message.includes("invalid_credentials")
  ) {
    return "E-Mail oder Passwort ist falsch.";
  }

  if (
    message.includes("email not confirmed") ||
    code === "email_not_confirmed"
  ) {
    return "E-Mail-Adresse ist noch nicht bestätigt.";
  }

  // Password grant against an OAuth-only account often surfaces as invalid credentials
  // or identity/provider hints — keep the message actionable.
  if (
    message.includes("oauth") ||
    message.includes("identity") ||
    code.includes("provider")
  ) {
    return "Für diesen Account ist kein Passwort-Login möglich.";
  }

  if (
    message.includes("failed to fetch") ||
    message.includes("network") ||
    message.includes("fetch") ||
    message.includes("dashboard ui") ||
    message.includes("supabase dashboard") ||
    code === "network_error"
  ) {
    return "Die Verbindung zu Supabase konnte nicht hergestellt werden.";
  }

  if (message.includes("missing required environment variable")) {
    return "Supabase-Umgebungsvariablen fehlen. .env.local prüfen und Dev-Server neu starten.";
  }

  return "Anmeldung fehlgeschlagen. Bitte erneut versuchen.";
}

/**
 * Next.js redirect()/refresh control-flow errors use a digest starting with NEXT_REDIRECT.
 * They must not be treated as login failures (often log as `{}`).
 */
function isNextRedirectError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof (error as { digest: unknown }).digest === "string" &&
    (error as { digest: string }).digest.startsWith("NEXT_REDIRECT")
  );
}

function serializeError(error: unknown) {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      stack: error.stack,
      cause: error.cause,
      digest:
        "digest" in error && typeof error.digest === "string"
          ? error.digest
          : undefined,
    };
  }

  if (typeof error === "object" && error !== null) {
    const digest =
      "digest" in error && typeof (error as { digest: unknown }).digest === "string"
        ? (error as { digest: string }).digest
        : undefined;
    let value = "[unserializable]";
    try {
      value = String(error);
    } catch {
      value = "[object threw on String()]";
    }
    return {
      type: typeof error,
      keys: Object.keys(error as object),
      digest,
      value,
    };
  }

  try {
    return { type: typeof error, value: String(error) };
  } catch {
    return { type: typeof error, value: "[unserializable]" };
  }
}

function isDev(): boolean {
  return process.env.NODE_ENV === "development";
}

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const trimmedEmail = email.trim();
    if (isDev()) {
      console.info("[Admin Login]", {
        step: "start",
        emailDomain: trimmedEmail.includes("@")
          ? trimmedEmail.split("@")[1]
          : "(invalid)",
      });
    }

    // Variant B: auth + allowlist inside try; client navigation OUTSIDE try/catch.
    let destination: "/dashboard" | null = null;

    try {
      // Drop leftover auth cookies (including chunks) so a burned refresh
      // token cannot be mixed with the new session.
      clearDocumentAuthCookies();

      let supabase;
      try {
        supabase = createClient();
      } catch (envError) {
        console.error("[Admin Login]", serializeError(envError));
        setError(
          envError instanceof Error &&
            envError.message.includes("Dashboard UI")
            ? "Die Verbindung zu Supabase konnte nicht hergestellt werden. NEXT_PUBLIC_SUPABASE_URL muss die API-URL (…supabase.co) sein, nicht die Dashboard-URL."
            : "Supabase-Umgebungsvariablen fehlen oder sind ungültig. .env.local prüfen und Dev-Server neu starten.",
        );
        setLoading(false);
        return;
      }

      const { data, error: signInError } =
        await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });

      if (isDev()) {
        console.info("[Admin Login]", {
          step: "signInWithPassword",
          ok: !signInError,
          hasUser: Boolean(data?.user),
          hasSession: Boolean(data?.session),
          userId: data?.user?.id ?? null,
          errorMessage: signInError?.message ?? null,
          errorStatus: signInError?.status ?? null,
          errorCode: (signInError as { code?: string } | null)?.code ?? null,
        });
      }

      if (signInError) {
        console.error("[Admin Login]", serializeError(signInError));
        setError(mapSignInError(signInError));
        setLoading(false);
        return;
      }

      if (!data.session || !data.user) {
        console.error("[Admin Login]", {
          step: "signInWithPassword",
          result: "missing_session_after_success",
        });
        setError(
          "Die Anmeldung war erfolgreich, aber die Session konnte nicht gespeichert werden.",
        );
        setLoading(false);
        return;
      }

      const access = await verifyAdminAccessAfterLogin();

      if (isDev()) {
        console.info("[Admin Login]", {
          step: "admin_check",
          allowed: access.ok,
          code: access.ok ? "allowlisted" : access.code,
        });
      }

      if (!access.ok) {
        setError(access.message);
        setLoading(false);
        return;
      }

      destination = access.redirectTo;
    } catch (unknownError) {
      // Do not treat Next.js control-flow redirects as login failures.
      if (isNextRedirectError(unknownError)) {
        if (isDev()) {
          console.info("[Admin Login]", {
            step: "ignored_next_redirect",
            digest: (unknownError as { digest: string }).digest,
          });
        }
        return;
      }

      console.error("[Admin Login]", serializeError(unknownError));
      const message =
        unknownError instanceof Error
          ? unknownError.message.toLowerCase()
          : "";
      if (
        message.includes("failed to fetch") ||
        message.includes("network") ||
        message.includes("dashboard ui")
      ) {
        setError("Die Verbindung zu Supabase konnte nicht hergestellt werden.");
      } else {
        setError(
          "Die Anmeldung ist fehlgeschlagen. Details stehen in der Browser-Konsole unter [Admin Login].",
        );
      }
      setLoading(false);
      return;
    }

    // Successful auth + allowlist: navigate outside try/catch.
    // Do NOT call router.refresh() while still on /login — that re-renders the
    // login Server Component which used to call redirect() and threw NEXT_REDIRECT
    // into this handler (logged as `[Admin Login] {}`).
    if (destination) {
      if (isDev()) {
        console.info("[Admin Login]", {
          step: "redirect",
          destination,
        });
      }
      router.replace(destination);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label
          htmlFor="email"
          className="block text-sm font-medium text-[var(--foreground)]"
        >
          E-Mail
        </label>
        <input
          id="email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1.5 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--foreground)] outline-none transition-colors focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)]"
        />
      </div>
      <div>
        <label
          htmlFor="password"
          className="block text-sm font-medium text-[var(--foreground)]"
        >
          Passwort
        </label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-1.5 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--foreground)] outline-none transition-colors focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)]"
        />
      </div>
      {error ? (
        <p className="text-sm text-[var(--danger)]" role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-[var(--radius-sm)] bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
      >
        {loading ? "Anmelden…" : "Anmelden"}
      </button>
    </form>
  );
}
