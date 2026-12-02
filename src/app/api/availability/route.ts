import { NextResponse } from "next/server";
import { z } from "zod";
import { getAvailabilityRange } from "@/features/availability/service";
import { rateLimit, clientKey } from "@/server/rate-limit";
import { todayISO } from "@/lib/date";

/**
 * GET /api/availability
 *
 * Source unique des disponibilités exposées au navigateur. Le tunnel de
 * réservation revérifie systématiquement le créneau à l'écriture : cette route
 * sert l'affichage, jamais la décision finale.
 */
export const dynamic = "force-dynamic";

const querySchema = z.object({
  activityId: z.string().min(1).max(60),
  /** Formule choisie : sa durée doit tenir entière dans l'agenda. */
  formulaId: z.string().min(1).max(60).optional(),
  /** Zone de déplacement : son trajet doit tenir aussi. */
  zoneId: z.string().min(1).max(40).optional(),
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  days: z.coerce.number().int().min(1).max(120).optional(),
});

export async function GET(request: Request) {
  const limit = rateLimit(clientKey(request, "availability"), 120, 60);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  const url = new URL(request.url);
  const parsed = querySchema.safeParse({
    activityId: url.searchParams.get("activityId") ?? "",
    formulaId: url.searchParams.get("formulaId") ?? undefined,
    zoneId: url.searchParams.get("zoneId") ?? undefined,
    from: url.searchParams.get("from") ?? undefined,
    days: url.searchParams.get("days") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_query" }, { status: 400 });
  }

  const range = await getAvailabilityRange(
    parsed.data.activityId,
    parsed.data.from ?? todayISO(),
    parsed.data.days ?? 60,
    parsed.data.formulaId ?? null,
    parsed.data.zoneId ?? null,
  );

  if (!range) {
    return NextResponse.json({ error: "activity_not_found" }, { status: 404 });
  }

  return NextResponse.json(range, {
    headers: {
      // Les disponibilités changent à chaque réservation : pas de cache public.
      "Cache-Control": "private, no-store",
    },
  });
}
