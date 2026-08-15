import { LoginForm } from "@/components/auth/LoginForm";

export const dynamic = "force-dynamic";

/**
 * Soft bounce for already-logged-in admins is handled by `src/proxy.ts`.
 */
export default function LoginPage() {
  return (
    <main className="relative flex min-h-screen items-center justify-center px-4 py-12">
      <div
        className="pointer-events-none absolute inset-0 opacity-70"
        aria-hidden
        style={{
          backgroundImage:
            "radial-gradient(ellipse 70% 50% at 50% -10%, rgba(26,68,43,0.12), transparent), radial-gradient(ellipse 50% 40% at 100% 100%, rgba(107,127,110,0.1), transparent)",
        }}
      />
      <div className="relative w-full max-w-md">
        <div className="mb-8 text-center">
          <p className="font-display text-4xl font-medium tracking-tight text-[var(--accent)]">
            OUT.
          </p>
          <p className="mt-2 text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-[var(--sage)]">
            Admin
          </p>
          <h1 className="mt-5 text-lg font-medium text-[var(--foreground)]">
            Willkommen zurück
          </h1>
          <p className="mt-2 text-sm text-[var(--muted)]">
            Zugang nur für freigeschaltete Admin-Konten.
          </p>
        </div>
        <div className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-raised)] p-6 shadow-[var(--shadow-soft)] sm:p-8">
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
