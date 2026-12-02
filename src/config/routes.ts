/**
 * Table des routes publiques.
 *
 * La structure d'URL est identique dans toutes les langues (/prestations/...),
 * la locale étant portée par un préfixe pour les langues autres que le
 * français. Le site est aujourd'hui servi en français seulement.
 */
export const routes = {
  home: "/",
  activities: "/prestations",
  activity: (slug: string) => `/prestations/${slug}`,
  gallery: "/galerie",
  about: "/a-propos",
  faq: "/faq",
  contact: "/contact",
  booking: "/reservation",
  bookingForActivity: (slug: string) => `/reservation?activite=${slug}`,
  /* Étape de règlement en ligne. Hors tunnel : la cliente y revient par le
     lien de son e-mail quand elle a fermé l'onglet avant de payer. */
  bookingPayment: (reference: string) => `/reservation/paiement/${reference}`,
  bookingConfirmation: (reference: string) => `/reservation/confirmation/${reference}`,
  feedback: (token: string) => `/experience-feedback/${token}`,
  terms: "/conditions",
} as const;

export const adminRoutes = {
  root: "/admin",
  login: "/admin/login",
  bookings: "/admin/reservations",
  /* Segment statique : Next le fait passer avant [id], pas de collision. */
  newBooking: "/admin/reservations/nouvelle",
  booking: (id: string) => `/admin/reservations/${id}`,
  calendar: "/admin/calendrier",
  relances: "/admin/relances",
  clients: "/admin/clientes",
  client: (key: string) => `/admin/clientes/${key}`,
  reviews: "/admin/avis",
  activities: "/admin/activites",
  activity: (id: string) => `/admin/activites/${id}`,
  settings: "/admin/parametres",
  auditLog: "/admin/journal",
} as const;

/** Entrées du menu principal — l'ordre fait foi sur desktop comme sur mobile. */
export const mainNav = [
  { key: "activities", href: routes.activities },
  { key: "gallery", href: routes.gallery },
  { key: "about", href: routes.about },
  { key: "faq", href: routes.faq },
  { key: "contact", href: routes.contact },
] as const;

export const footerNav = {
  explore: [
    { key: "activities", href: routes.activities },
    { key: "gallery", href: routes.gallery },
  ],
  info: [
    { key: "about", href: routes.about },
    { key: "faq", href: routes.faq },
    { key: "contact", href: routes.contact },
  ],
} as const;
