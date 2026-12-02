import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getDictionary } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { routes } from "@/config/routes";
import { buildMetadata } from "@/lib/seo";
import { listPublishedActivities } from "@/server/repositories/activities.repository";
import { toActivityViews } from "@/features/activities/view";
import { paymentMethodDescriptors } from "@/features/payments";
import { BookingFlow } from "@/features/booking/components/BookingFlow";
import { Section } from "@/components/ui/Section";
import { Skeleton } from "@/components/ui/States";
import type { Locale } from "@/types";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const dict = await getDictionary(locale);
  return buildMetadata({
    title: dict.seo.booking.title,
    description: dict.seo.booking.description,
    path: routes.booking,
    locale: (isLocale(locale) ? locale : "fr") as Locale,
    // Le tunnel n'a pas vocation à être indexé : les pages d'activité le sont.
    noIndex: true,
  });
}

export default async function BookingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const dict = await getDictionary(locale);
  const views = toActivityViews(await listPublishedActivities(), dict);
  /* Seuls les moyens configurés sont proposés : tant que Locksee n'a pas de
     compte marchand (Unitech Pay), la cliente règle au salon, sans voir de
     moyen « bientôt disponible ». Ils apparaissent seuls une fois configurés. */
  const methods = paymentMethodDescriptors().filter((method) => method.available);

  return (
    <Section spacing="lg" className="pt-28 md:pt-36">
      <header className="mb-10 max-w-2xl">
        <p className="text-label text-clay-600 uppercase">{dict.nav.book}</p>
        <h1 className="mt-3 text-h1">{dict.booking.title}</h1>
      </header>

      {/* useSearchParams impose une frontière Suspense : le squelette
          reproduit la structure finale pour éviter tout saut de mise en page. */}
      <Suspense fallback={<BookingSkeleton />}>
        <BookingFlow views={views} paymentMethods={methods} />
      </Suspense>
    </Section>
  );
}

function BookingSkeleton() {
  return (
    <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
      <div className="space-y-6 lg:col-span-7 xl:col-span-8">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-10 w-2/3" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      </div>
      <div className="hidden lg:col-span-5 lg:block xl:col-span-4">
        <Skeleton className="h-72" />
      </div>
    </div>
  );
}
