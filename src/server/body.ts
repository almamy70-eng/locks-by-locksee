import "server-only";

/**
 * Lecture bornée du corps d'une requête.
 *
 * `request.json()` lit tout, sans limite. L'instance Render n'a que 512 Mo : un
 * seul envoi de quelques centaines de Mo vers /api/bookings suffisait à la
 * faire redémarrer, réservations en cours comprises. Une réservation pèse
 * moins de 4 Ko ; tout ce qui dépasse la limite est refusé sans être lu.
 *
 * L'en-tête Content-Length n'est pas une garantie (il peut manquer ou mentir,
 * en envoi par morceaux) : le flux est donc compté octet par octet.
 */
export class BodyTooLargeError extends Error {}

export async function readBodyText(request: Request, maxBytes: number): Promise<string> {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) throw new BodyTooLargeError();

  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new BodyTooLargeError();
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

/** JSON borné. Lève BodyTooLargeError ou SyntaxError. */
export async function readJson(request: Request, maxBytes: number): Promise<unknown> {
  return JSON.parse(await readBodyText(request, maxBytes));
}
