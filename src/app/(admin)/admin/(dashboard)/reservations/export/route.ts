import { z } from "zod";
import { requireRole } from "@/server/auth";
import { listBookings } from "@/server/repositories/bookings.repository";
import { listActivities } from "@/server/repositories/activities.repository";
import { logAdminAction } from "@/server/repositories/audit.repository";
import { activityTitleMap } from "@/features/admin/data";
import { bookingsToCsv, csvFilename } from "@/features/admin/csv";

/**
 * GET /admin/reservations/export
 *
 * Export CSV de la liste, filtres compris. Le fichier contient des données
 * personnelles (noms, téléphones, e-mails) : l'accès est donc soumis au même
 * contrôle de rôle que le reste de l'administration, et chaque extraction est
 * tracée dans le journal — savoir qui a sorti le fichier de clients, et quand,
 * fait partie des obligations élémentaires.
 */
export const dynamic = "force-dynamic";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const querySchema = z.object({
  statut: z.enum(["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED"]).optional(),
  du: z.string().regex(ISO_DATE).optional(),
  au: z.string().regex(ISO_DATE).optional(),
});

export async function GET(request: Request) {
  const session = await requireRole("STAFF");
  if (!session) {
    return new Response("Non autorisé", { status: 401 });
  }

  const url = new URL(request.url);
  const parsed = querySchema.safeParse({
    statut: url.searchParams.get("statut") ?? undefined,
    du: url.searchParams.get("du") ?? undefined,
    au: url.searchParams.get("au") ?? undefined,
  });

  if (!parsed.success) {
    return new Response("Paramètres invalides", { status: 400 });
  }

  const { statut, du, au } = parsed.data;

  const [bookings, activities, titles] = await Promise.all([
    listBookings({ status: statut, fromDate: du, toDate: au }),
    listActivities(),
    activityTitleMap(),
  ]);

  const csv = bookingsToCsv(bookings, activities, titles);

  await logAdminAction({
    actor: session.role,
    action: "booking.export",
    target: `${bookings.length} réservation(s)`,
    details: { statut: statut ?? "toutes", du: du ?? null, au: au ?? null },
  });

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${csvFilename(du, au)}"`,
      /* Un fichier de clients n'a rien à faire dans un cache intermédiaire. */
      "Cache-Control": "no-store, private",
    },
  });
}
