import { requireAdmin } from "@/lib/admin/auth";
import { AppShell } from "@/components/dashboard/AppShell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await requireAdmin();

  return <AppShell email={admin.email}>{children}</AppShell>;
}
