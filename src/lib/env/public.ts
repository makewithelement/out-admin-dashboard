/**
 * Public env — safe to import from Client Components.
 */

function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

/**
 * Supabase Auth/API base URL must be https://<project-ref>.supabase.co
 * (or a custom API domain) — never the dashboard UI URL.
 */
export function normalizeSupabaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, "");
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL is invalid. Expected https://<project-ref>.supabase.co",
    );
  }

  if (
    url.hostname === "supabase.com" ||
    url.pathname.includes("/dashboard/project/")
  ) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL points to the Supabase Dashboard UI, not the API. Use https://<project-ref>.supabase.co from Project Settings → API.",
    );
  }

  return trimmed;
}

export function getPublicSupabaseEnv() {
  const url = normalizeSupabaseUrl(
    required(
      "NEXT_PUBLIC_SUPABASE_URL",
      process.env.NEXT_PUBLIC_SUPABASE_URL,
    ),
  );

  const publishableKey = required(
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );

  return { url, publishableKey };
}
