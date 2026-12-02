import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "@/app/globals.css";

/**
 * Layout racine de l'administration.
 *
 * L'admin est monolingue (français) et volontairement séparée du site public :
 * elle ne partage ni la navigation, ni le tunnel i18n, ni les polices
 * éditoriales. Inter seule suffit — une interface de gestion n'a pas besoin
 * d'une typographie de titrage, et cela retire une police du chargement.
 */
const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "Administration — Locks By Locksee",
  // Aucune page d'administration ne doit apparaître dans un moteur de recherche.
  robots: { index: false, follow: false, nocache: true },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0e222d",
};

export default function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr" data-scroll-behavior="smooth" className={inter.variable}>
      <body className="min-h-screen bg-sand-50 text-ink antialiased">{children}</body>
    </html>
  );
}
