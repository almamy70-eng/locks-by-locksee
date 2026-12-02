import "server-only";

import QRCode from "qrcode";

/**
 * QR code de la page de paiement Wave.
 *
 * Wave ne fournit pas de QR code, seulement une page de paiement. Sur
 * ordinateur, le client ne peut rien en faire : son application Wave est sur
 * son téléphone. On encode donc l'adresse de cette page, à scanner.
 *
 * Seules les adresses `https` sont encodées — la même règle que pour les liens
 * renvoyés par le fournisseur, qui finissent dans un attribut `href`.
 */
export async function checkoutQrDataUrl(
  checkoutUrl: string | undefined | null,
): Promise<string | null> {
  if (!checkoutUrl || !/^https:\/\//i.test(checkoutUrl)) return null;
  return QRCode.toDataURL(checkoutUrl, {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 480,
    color: { dark: "#261f18", light: "#ffffff" },
  }).catch(() => null);
}
