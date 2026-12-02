import Link from "next/link";
import { getDictionary } from "@/i18n";
import { defaultLocale } from "@/i18n/config";
import { routes } from "@/config/routes";
import { Section } from "@/components/ui/Section";

/**
 * Page 404 du site public.
 *
 * `not-found` ne reçoit pas les paramètres de route : on affiche donc la
 * langue par défaut, avec un chemin de retour toujours valide.
 */
export default async function NotFound() {
  const dict = await getDictionary(defaultLocale);

  return (
    <Section spacing="xl">
      <div className="mx-auto max-w-lg py-10 text-center">
        <p className="font-display text-[5rem] leading-none font-semibold text-clay-300">
          404
        </p>
        <h1 className="mt-4 text-h2">{dict.states.notFoundTitle}</h1>
        <p className="mt-3 text-body-lg text-ink-muted">{dict.states.notFoundBody}</p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            href={routes.home}
            className="inline-flex h-12 items-center justify-center rounded-full bg-deep-800 px-6 text-button font-semibold text-shell"
          >
            {dict.states.notFoundCta}
          </Link>
          <Link
            href={routes.activities}
            className="inline-flex h-12 items-center justify-center rounded-full border border-line-strong px-6 text-button font-semibold"
          >
            {dict.nav.activities}
          </Link>
        </div>
      </div>
    </Section>
  );
}
