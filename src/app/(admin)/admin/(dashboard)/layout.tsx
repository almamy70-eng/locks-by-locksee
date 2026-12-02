import { redirect } from "next/navigation";
import { requireRole } from "@/server/auth";
import { adminRoutes } from "@/config/routes";
import { AdminShell } from "@/features/admin/components/AdminShell";

/**
 * Garde d'accès de l'administration.
 *
 * Toutes les pages de gestion vivent sous ce layout : le contrôle de session
 * est donc appliqué en un seul endroit et ne peut pas être oublié sur une
 * nouvelle page. Les Server Actions revérifient malgré tout le rôle de leur
 * côté — une garde d'affichage n'est pas une garde d'écriture.
 */
export const dynamic = "force-dynamic";

export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireRole("STAFF");
  if (!session) redirect(adminRoutes.login);

  return <AdminShell role={session.role}>{children}</AdminShell>;
}
