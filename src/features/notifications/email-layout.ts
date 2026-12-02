import { siteConfig } from "@/config/site";
import { EMAIL_LOGO_CID } from "./logo-data";

/**
 * =============================================================================
 * GABARIT HTML DES E-MAILS
 * =============================================================================
 *
 * Un e-mail n'est pas une page web. Les contraintes qui dictent tout ce
 * fichier, et qui expliquent pourquoi le code paraît daté :
 *
 *   - Outlook (Windows) affiche le HTML avec le moteur de Word : ni flexbox,
 *     ni grid, ni `border-radius` fiable. D'où les tableaux imbriqués.
 *   - Gmail supprime les balises `<style>` dans certains contextes : tous les
 *     styles sont donc EN LIGNE, sans exception.
 *   - Les polices web ne se chargent pas. On se rabat sur Georgia (serif) et
 *     la pile système (sans), qui existent partout et se rapprochent le plus
 *     de Literata et Inter.
 *   - Les images sont bloquées par défaut chez beaucoup de destinataires.
 *     AUCUNE information n'est donc portée par une image seule : le nom de
 *     l'établissement est du texte, le logo n'est qu'un ornement.
 *
 * La largeur est bornée à 600 px, la seule valeur qui passe partout, y compris
 * sur le volet de lecture d'Outlook.
 * =============================================================================
 */

const C = {
  deep: "#120d09",
  deepSoft: "#362d23",
  shell: "#fbf8f3",
  sand: "#f7f0e5",
  sandLine: "#e0cfb2",
  rose: "#c9a23a",
  clay: "#8a6416",
  action: "#8a6416",
  ink: "#1a1410",
  inkMuted: "#6b5f53",
  white: "#ffffff",
} as const;

const FONT_SANS =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const FONT_SERIF = "Georgia, 'Times New Roman', Times, serif";

/** Échappement : les valeurs viennent de saisies clients, jamais de nous. */
function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export interface EmailRow {
  label: string;
  value: string;
  /** Met la valeur en avant — utilisé pour la référence de réservation. */
  strong?: boolean;
}

export interface EmailContact {
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  address: string | null;
}

export interface EmailLayoutInput {
  locale: "fr" | "en";
  /** Titre principal, en serif. */
  title: string;
  /** Un ou deux paragraphes d'introduction. */
  intro: string[];
  /** Tableau de détails, optionnel. */
  rows?: EmailRow[];
  cta?: { label: string; url: string };
  /** Action secondaire, présentée dans un encadré sous le bouton principal. */
  secondary?: { label: string; url: string; note?: string };
  /** Mention discrète en fin de corps. */
  footnote?: string;
  contact: EmailContact;
}

/**
 * Bouton secondaire, en contour.
 *
 * Un lien texte se perd dans un e-mail ; une demande d'avis Google mérite la
 * même visibilité que l'action principale, sans pour autant lui faire
 * concurrence — d'où le contour plutôt que l'aplat orange.
 */
function outlineButton(label: string, url: string, note?: string): string {
  return `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
       style="margin:24px 0 0 0;background-color:${C.sand};border:1px solid ${C.sandLine};border-radius:10px;">
  <tr>
    <td style="padding:20px 22px;">
      ${
        note
          ? `<p style="margin:0 0 14px 0;font-family:${FONT_SANS};font-size:14px;line-height:1.6;color:${C.ink};">${esc(note)}</p>`
          : ""
      }
      <table role="presentation" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td align="center" style="border:2px solid ${C.deep};border-radius:999px;">
            <a href="${esc(url)}"
               style="display:inline-block;padding:11px 26px;font-family:${FONT_SANS};font-size:14px;font-weight:700;color:${C.deep};text-decoration:none;border-radius:999px;">
              ${esc(label)}
            </a>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>`;
}

/** Bouton « bulletproof » : un tableau, car Outlook ignore le padding des liens. */
function button(label: string, url: string): string {
  return `
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 4px 0;">
  <tr>
    <td align="center" bgcolor="${C.action}" style="border-radius:999px;">
      <a href="${esc(url)}"
         style="display:inline-block;padding:15px 34px;font-family:${FONT_SANS};font-size:15px;font-weight:700;color:${C.white};text-decoration:none;border-radius:999px;">
        ${esc(label)}
      </a>
    </td>
  </tr>
</table>`;
}

function detailRows(rows: EmailRow[]): string {
  return rows
    .map(
      (row, index) => `
  <tr>
    <td style="padding:${index === 0 ? "0" : "11px"} 0 0 0;font-family:${FONT_SANS};font-size:13px;color:${C.inkMuted};width:42%;vertical-align:top;">
      ${esc(row.label)}
    </td>
    <td style="padding:${index === 0 ? "0" : "11px"} 0 0 0;font-family:${FONT_SANS};font-size:${row.strong ? "17px" : "14px"};font-weight:${row.strong ? "700" : "500"};color:${C.ink};vertical-align:top;">
      ${esc(row.value)}
    </td>
  </tr>`,
    )
    .join("");
}

function contactBlock(contact: EmailContact): string {
  const items: string[] = [];

  if (contact.phone) {
    items.push(
      `<a href="tel:${esc(contact.phone.replace(/\s/g, ""))}" style="color:${C.deepSoft};text-decoration:none;">${esc(contact.phone)}</a>`,
    );
  }
  if (contact.whatsapp && contact.whatsapp !== contact.phone) {
    items.push(
      `<a href="https://wa.me/${esc(contact.whatsapp.replace(/[^0-9]/g, ""))}" style="color:${C.deepSoft};text-decoration:none;">WhatsApp</a>`,
    );
  }
  if (contact.email) {
    items.push(
      `<a href="mailto:${esc(contact.email)}" style="color:${C.deepSoft};text-decoration:none;">${esc(contact.email)}</a>`,
    );
  }

  const lines = [
    items.length > 0 ? items.join(" &nbsp;·&nbsp; ") : "",
    contact.address ? esc(contact.address) : "",
    `<a href="${esc(siteConfig.url)}" style="color:${C.clay};text-decoration:none;">${esc(siteConfig.url.replace(/^https?:\/\//, ""))}</a>`,
  ].filter(Boolean);

  return `
<tr>
  <td style="padding:22px 32px 26px 32px;background-color:${C.sand};border-top:1px solid ${C.sandLine};">
    <p style="margin:0 0 6px 0;font-family:${FONT_SERIF};font-size:15px;color:${C.deep};">
      Locks By Locksee
    </p>
    ${lines
      .map(
        (line) =>
          `<p style="margin:0 0 4px 0;font-family:${FONT_SANS};font-size:12px;line-height:1.6;color:${C.inkMuted};">${line}</p>`,
      )
      .join("")}
  </td>
</tr>`;
}

export function renderEmailHtml(input: EmailLayoutInput): string {
  const fr = input.locale === "fr";
  const { title, intro, rows, cta, secondary, footnote, contact } = input;

  return `<!doctype html>
<html lang="${fr ? "fr" : "en"}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${esc(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:${C.sand};">

<!-- Aperçu affiché dans la liste des messages, avant ouverture. -->
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">
  ${esc(intro[0] ?? title)}
</div>

<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${C.sand};">
  <tr>
    <td align="center" style="padding:24px 12px;">

      <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"
             style="width:600px;max-width:100%;background-color:${C.shell};border-radius:14px;overflow:hidden;">

        <!-- En-tête : le nom est du TEXTE, il survit au blocage des images. -->
        <tr>
          <td style="padding:26px 32px;background-color:${C.deep};">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="vertical-align:middle;padding-right:13px;">
                  <img src="cid:${EMAIL_LOGO_CID}" width="42" height="42" alt=""
                       style="display:block;border:0;border-radius:42px;">
                </td>
                <td style="vertical-align:middle;">
                  <div style="font-family:${FONT_SERIF};font-size:18px;font-weight:700;color:${C.white};letter-spacing:-0.2px;">
                    Locks By Locksee
                  </div>
                  <div style="margin-top:3px;font-family:${FONT_SANS};font-size:10px;font-weight:700;letter-spacing:2px;color:${C.sandLine};text-transform:uppercase;">
                    Cité Fadia · Dakar
                  </div>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- Filet or : rappel de la charte, sans dépendre d'une image. -->
        <tr><td style="height:4px;background-color:${C.rose};font-size:0;line-height:0;">&nbsp;</td></tr>

        <tr>
          <td style="padding:34px 32px 30px 32px;">
            <h1 style="margin:0 0 16px 0;font-family:${FONT_SERIF};font-size:27px;line-height:1.25;font-weight:700;color:${C.deep};">
              ${esc(title)}
            </h1>

            ${intro
              .map(
                (paragraph) =>
                  `<p style="margin:0 0 13px 0;font-family:${FONT_SANS};font-size:15px;line-height:1.65;color:${C.ink};">${esc(paragraph)}</p>`,
              )
              .join("")}

            ${
              rows && rows.length > 0
                ? `
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
                   style="margin:22px 0 0 0;background-color:${C.white};border:1px solid ${C.sandLine};border-radius:10px;">
              <tr>
                <td style="padding:20px 22px;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                    ${detailRows(rows)}
                  </table>
                </td>
              </tr>
            </table>`
                : ""
            }

            ${cta ? button(cta.label, cta.url) : ""}

            ${secondary ? outlineButton(secondary.label, secondary.url, secondary.note) : ""}

            ${
              footnote
                ? `<p style="margin:22px 0 0 0;padding-top:16px;border-top:1px solid ${C.sandLine};font-family:${FONT_SANS};font-size:12px;line-height:1.6;color:${C.inkMuted};">${esc(footnote)}</p>`
                : ""
            }
          </td>
        </tr>

        ${contactBlock(contact)}
      </table>

    </td>
  </tr>
</table>
</body>
</html>`;
}
