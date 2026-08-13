"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { signOutAction } from "@/lib/admin/actions";
import {
  IconClose,
  IconMenu,
  IconOverview,
  IconPush,
  IconRoutes,
  IconSystem,
  IconTours,
  IconUsers,
  IconWalks,
} from "@/components/ui/icons";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
  soon?: boolean;
};

type NavGroup = {
  title: string;
  items: NavItem[];
};

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Übersicht",
    items: [
      {
        href: "/dashboard",
        label: "Dashboard",
        icon: IconOverview,
        exact: true,
      },
    ],
  },
  {
    title: "Nutzer und Aktivität",
    items: [
      { href: "/dashboard/users", label: "Nutzer", icon: IconUsers },
      { href: "/dashboard/walks", label: "Walks", icon: IconWalks },
      { href: "/dashboard/routes", label: "Routen", icon: IconRoutes },
    ],
  },
  {
    title: "Inhalte",
    items: [
      {
        href: "/dashboard/special-tours",
        label: "Besondere Touren",
        icon: IconTours,
      },
    ],
  },
  {
    title: "Kommunikation",
    items: [
          {
            href: "/dashboard/push",
            label: "Push-Nachrichten",
            icon: IconPush,
          },
    ],
  },
  {
    title: "System",
    items: [
      {
        href: "/dashboard/unavailable",
        label: "Noch nicht verfügbar",
        icon: IconSystem,
      },
    ],
  },
];

function isActive(pathname: string, item: NavItem) {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function Brand() {
  return (
    <div className="px-1">
      <p className="font-display text-2xl font-medium tracking-tight text-[var(--accent)]">
        OUT.
      </p>
      <p className="mt-0.5 text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-[var(--sage)]">
        Admin
      </p>
    </div>
  );
}

function NavContent({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 py-2">
      {NAV_GROUPS.map((group) => (
        <div key={group.title}>
          <p className="mb-2 px-3 text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
            {group.title}
          </p>
          <ul className="space-y-1">
            {group.items.map((item) => {
              const active = isActive(pathname, item);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    className={`flex items-center gap-2.5 rounded-[var(--radius-sm)] px-3 py-2 text-sm transition-colors ${
                      active
                        ? "bg-[var(--accent-soft)] font-medium text-[var(--accent)]"
                        : "text-[var(--muted-strong)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
                    }`}
                  >
                    <Icon className="shrink-0 opacity-80" />
                    <span className="truncate">{item.label}</span>
                    {item.soon ? (
                      <span className="ml-auto rounded-full bg-[var(--surface-muted)] px-1.5 py-0.5 text-[0.6rem] font-medium uppercase tracking-wide text-[var(--muted)]">
                        Bald
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function AccountFooter({ email }: { email: string }) {
  return (
    <div className="border-t border-[var(--border)] px-4 py-4">
      <p className="truncate text-xs text-[var(--muted)]" title={email}>
        {email}
      </p>
      <form action={signOutAction} className="mt-2">
        <button
          type="submit"
          className="text-xs font-medium text-[var(--accent)] underline-offset-2 hover:underline"
        >
          Abmelden
        </button>
      </form>
    </div>
  );
}

export function AppShell({
  email,
  children,
}: {
  email: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="min-h-screen lg:flex">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[var(--sidebar-width)] shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface)] lg:flex">
        <div className="px-5 py-6">
          <Brand />
        </div>
        <NavContent pathname={pathname} />
        <AccountFooter email={email} />
      </aside>

      {/* Mobile top bar */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)]/95 px-4 py-3 backdrop-blur lg:hidden">
        <Brand />
        <button
          type="button"
          aria-label="Menü öffnen"
          onClick={() => setOpen(true)}
          className="rounded-[var(--radius-sm)] border border-[var(--border)] p-2 text-[var(--foreground)]"
        >
          <IconMenu />
        </button>
      </div>

      {/* Mobile drawer */}
      {open ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Menü schließen"
            className="absolute inset-0 bg-[var(--foreground)]/25"
            onClick={() => setOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 flex w-[min(20rem,88vw)] flex-col bg-[var(--surface)] shadow-[var(--shadow-soft)]">
            <div className="flex items-center justify-between px-5 py-5">
              <Brand />
              <button
                type="button"
                aria-label="Menü schließen"
                onClick={() => setOpen(false)}
                className="rounded-[var(--radius-sm)] p-2 text-[var(--muted)]"
              >
                <IconClose />
              </button>
            </div>
            <NavContent
              pathname={pathname}
              onNavigate={() => setOpen(false)}
            />
            <AccountFooter email={email} />
          </aside>
        </div>
      ) : null}

      <div className="min-w-0 flex-1">
        <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10">
          {children}
        </main>
      </div>
    </div>
  );
}
