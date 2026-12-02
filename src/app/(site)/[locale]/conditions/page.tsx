import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary } from "@/i18n";
import { isLocale, localizedPath } from "@/i18n/config";
import { routes } from "@/config/routes";
import { buildMetadata } from "@/lib/seo";
import { siteConfig, fieldValue } from "@/config/site";
import {
  termsSections,
  termsRevision,
  termsAreComplete,
  isSectionComplete,
} from "@/config/terms";
import { Section } from "@/components/ui/Section";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { Alert } from "@/components/ui/Feedback";
import { ButtonLink } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Badge";
import type { Locale } from "@/types";

/**
 * Conditions de réservation.
 *
 * Les clauses vivent dans src/config/terms.ts, où chacune porte un statut.
 * Cette page ne fait que les rendre : elle n'écrit aucun texte juridique.
 *
 * Deux conséquences tenues par le code, et non par la vigilance :
 *   - l'indexation est DÉDUITE de l'état des clauses (`termsAreComplete`) :
 *     le jour où elles sont complètes, la page devient indexable sans qu'on
 *     ait à se souvenir de retirer un drapeau ;
 *   - une section non rédigée affiche qu'elle ne l'est pas, et renvoie vers
 *     le contact. Un visiteur qui cherche le délai d'annulation obtient une
 *     phrase honnête et un numéro de téléphone, pas une page muette.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const dict = await getDictionary(locale);
  return buildMetadata({
    title: dict.termsPage.title,
    description: dict.termsPage.description,
    path: routes.terms,
    locale: (isLocale(locale) ? locale : "fr") as Locale,
    /* Tant qu'une clause manque, le document n'est pas publiable. */
    noIndex: !termsAreComplete(),
  });
}

export default async function TermsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const dict = await getDictionary(locale);
  const complete = termsAreComplete();

  const company = fieldValue(siteConfig.legal.companyName);
  const registration = fieldValue(siteConfig.legal.registration);
  const legalLine = [company, registration].filter(Boolean).join(" — ");

  return (
    <Section spacing="lg" className="pt-28 md:pt-36">
      <div className="max-w-3xl">
        <Breadcrumbs
          items={[
            { name: dict.nav.home, path: routes.home },
            { name: dict.footer.terms, path: routes.terms },
          ]}
          locale={locale}
          label={dict.nav.breadcrumb}
          className="mb-6"
        />

        <Eyebrow>{dict.termsPage.eyebrow}</Eyebrow>
        <h1 className="mt-3 text-h1">{dict.termsPage.title}</h1>
        <p className="mt-4 text-body-lg text-ink-muted">
          {dict.termsPage.description}
        </p>

        {!complete ? (
          <Alert
            tone="warning"
            title={dict.termsPage.incompleteTitle}
            className="mt-8"
            action={
              <ButtonLink
                href={localizedPath(routes.contact, locale)}
                variant="outline"
                size="sm"
              >
                {dict.termsPage.contactCta}
              </ButtonLink>
            }
          >
            {dict.termsPage.incompleteBody}
          </Alert>
        ) : null}

        {/* Sommaire : neuf sections, dont plusieurs en attente. Le lecteur doit
            pouvoir atteindre la bonne sans parcourir tout le document. */}
        <nav aria-label={dict.termsPage.title} className="mt-10">
          <ol className="space-y-1.5">
            {termsSections.map((section, index) => (
              <li key={section.id} className="text-body">
                <a
                  href={`#${section.id}`}
                  className="text-ink-muted underline decoration-ink-muted/30 underline-offset-4 transition-colors hover:text-ink hover:decoration-ink"
                >
                  <span className="tabular-nums">{index + 1}.</span>{" "}
                  {section.heading[locale]}
                </a>
                {!isSectionComplete(section) ? (
                  <span className="ml-2 text-caption text-status-pending">
                    (
                    {section.body
                      ? dict.termsPage.tocPartial
                      : dict.termsPage.tocPending}
                    )
                  </span>
                ) : null}
              </li>
            ))}
          </ol>
        </nav>

        <div className="mt-12 space-y-10">
          {termsSections.map((section, index) => {
            const paragraphs = section.body?.[locale] ?? null;
            const isLegal = section.id === "mentions-legales";

            return (
              <section key={section.id} id={section.id} className="scroll-mt-28">
                <h2 className="text-h3">
                  <span className="text-ink-muted tabular-nums">
                    {index + 1}.
                  </span>{" "}
                  {section.heading[locale]}
                </h2>

                {paragraphs ? (
                  <div className="mt-3 space-y-3">
                    {paragraphs.map((paragraph) => (
                      <p key={paragraph} className="text-body text-ink-muted">
                        {paragraph}
                      </p>
                    ))}
                  </div>
                ) : null}

                {/* Les mentions légales affichent ce qui est déjà connu, même
                    si la clause complète n'est pas rédigée. */}
                {isLegal && legalLine ? (
                  <p className="mt-3 text-body text-ink-muted">{legalLine}</p>
                ) : null}

                {/* Une section peut être rédigée tout en restant incomplète :
                    « Données personnelles » décrit ce que le site fait, mais la
                    durée de conservation n'est pas arrêtée. Dire d'un texte
                    présent qu'il « n'est pas rédigé » serait faux. */}
                {!isSectionComplete(section) ? (
                  <p className="mt-3 text-body text-status-pending">
                    {paragraphs
                      ? dict.termsPage.sectionPartial
                      : dict.termsPage.sectionPending}
                  </p>
                ) : null}
              </section>
            );
          })}
        </div>

        <p className="mt-14 border-t border-line pt-6 text-caption text-ink-muted">
          {termsRevision
            ? `${dict.termsPage.revisionLabel} ${termsRevision.label} — ${termsRevision.date}`
            : dict.termsPage.noRevision}
        </p>
      </div>
    </Section>
  );
}
