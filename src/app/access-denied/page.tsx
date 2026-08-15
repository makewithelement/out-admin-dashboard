import Link from "next/link";

export const dynamic = "force-dynamic";

export default function AccessDeniedPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-raised)] p-8 text-center shadow-[var(--shadow-soft)]">
        <p className="font-display text-2xl font-medium text-[var(--accent)]">
          OUT.
        </p>
        <h1 className="mt-4 text-xl font-semibold text-[var(--foreground)]">
          Zugriff verweigert
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">
          Dieses Konto ist nicht für das Admin-Dashboard freigeschaltet. Die
          Session wurde beendet.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-block rounded-[var(--radius-sm)] bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[var(--accent-hover)]"
        >
          Zur Anmeldung
        </Link>
      </div>
    </main>
  );
}
