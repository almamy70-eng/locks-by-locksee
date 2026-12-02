/**
 * Dictionnaire FR — source de vérité typographique et sémantique du produit.
 * Le type `Dictionary` (src/i18n/types.ts) est dérivé de ce fichier.
 *
 * RÈGLE : aucun chiffre commercial, aucune note, aucun avis, aucune
 * certification n'est écrit ici. Ces éléments viennent soit de la configuration
 * (src/config/site.ts, src/config/activities.ts), soit de la base de données.
 */
const fr = {
  meta: {
    localeName: "Français",
    switchTo: "Switch to English",
  },

  common: {
    book: "Réserver",
    bookNow: "Réserver mon rendez-vous",
    bookThis: "Réserver cette prestation",
    discover: "Découvrir",
    discoverActivities: "Découvrir nos prestations",
    learnMore: "En savoir plus",
    seeAll: "Tout voir",
    from: "À partir de",
    priceOnRequest: "Tarif communiqué à la confirmation",
    priceToConfirm: "Tarif à confirmer",
    perPerson: "",
    perGroup: "par groupe",
    perVehicle: "par véhicule",
    perBoat: "par séance",
    duration: "Durée",
    capacity: "Capacité",
    participants: "Personnes",
    participant: "personne",
    participantsPlural: "personnes",
    price: "Tarif",
    total: "Total",
    minutes: "min",
    hours: "h",
    loading: "Chargement…",
    retry: "Réessayer",
    close: "Fermer",
    back: "Retour",
    previous: "Précédent",
    next: "Suivant",
    continue: "Continuer",
    confirm: "Confirmer",
    cancel: "Annuler",
    save: "Enregistrer",
    required: "obligatoire",
    optional: "facultatif",
    yes: "Oui",
    no: "Non",
    contactUs: "Nous contacter",
    whatsapp: "WhatsApp",
    call: "Appeler",
    email: "E-mail",
    copy: "Copier",
    copied: "Copié",
    demoData: "Donnée de démonstration",
    toBeProvided: "À fournir",
    skipToContent: "Aller au contenu principal",
    openMenu: "Ouvrir le menu",
    closeMenu: "Fermer le menu",
    changeLanguage: "Changer de langue",
    scrollHint: "Faites défiler",
    image: "Image",
    of: "sur",
    new: "Nouveau",
  },

  nav: {
    activities: "Prestations",
    gallery: "Réalisations",
    about: "Locksee",
    faq: "FAQ",
    contact: "Contact",
    home: "Accueil",
    book: "Réserver",
    breadcrumb: "Fil d'Ariane",
  },

  home: {
    hero: {
      eyebrow: "Pose et entretien de locks · Déplacement possible",
      slidesLabel: "Choisir une photo",
      title: "Vos locks, notre passion.",
      description:
        "Micro locks, sisterlocks, dreadlocks, resserrage et soins. Choisissez votre prestation et votre créneau en une minute : Locksee vous confirme votre rendez-vous.",
      ctaPrimary: "Réserver mon rendez-vous",
      ctaSecondary: "Voir les prestations",
      locationBadge: "Cité Fadia, Dakar",
    },
    intro: {
      eyebrow: "Locks By Locksee",
      title: "Confiez vos cheveux à des mains expertes",
      description:
        "De la première pose au resserrage, chaque étape compte pour des locks nettes, solides et naturelles. Locksee vous accueille à Cité Fadia, ou se déplace chez vous.",
    },
    activities: {
      eyebrow: "Nos prestations",
      title: "Pose, entretien, réparation",
      description:
        "Chaque prestation affiche sa durée réelle : le calendrier ne propose que les créneaux où elle tient entièrement.",
      cta: "Toutes les prestations",
    },
    why: {
      eyebrow: "Notre engagement",
      title: "Beauté naturelle, qualité, satisfaction",
      items: [
        {
          title: "Réservation en une minute",
          description:
            "Vous choisissez la prestation, la date et l'heure. Pas d'allers-retours par message pour trouver un créneau.",
        },
        {
          title: "Le temps qu'il faut",
          description:
            "Une pose de locks demande des heures de travail minutieux : votre créneau est bloqué pour toute la durée de la prestation.",
        },
        {
          title: "Un suivi dans la durée",
          description:
            "Vos locks évoluent : Locksee vous conseille à chaque passage et vous rappelle quand vient le moment du resserrage.",
        },
        {
          title: "Paiement simple",
          description:
            "Réglez au salon ou par les moyens de paiement mobiles disponibles au Sénégal.",
        },
      ],
    },
    carnet: {
      eyebrow: "Suivi",
      title: "Votre carnet de locks",
      description:
        "Des locks réussies, c'est une pose soignée puis un entretien régulier. Le site s'occupe de vous le rappeler.",
      items: [
        {
          title: "Rappel la veille du rendez-vous",
          description: "Un e-mail avec l'heure et le lieu, pour ne rien oublier.",
        },
        {
          title: "Rappel du resserrage",
          description:
            "Si vous le souhaitez, un e-mail quand vos racines ont besoin d'un resserrage, quelques semaines après votre passage.",
        },
        {
          title: "Conseils personnalisés",
          description:
            "Une question sur l'entretien entre deux rendez-vous ? Écrivez à Locksee sur WhatsApp.",
        },
      ],
    },
    gallery: {
      eyebrow: "Réalisations",
      title: "Des locks qui vous ressemblent",
      description: "Micro locks, sisterlocks et dreadlocks réalisées par Locksee.",
      cta: "Voir les réalisations",
    },
    reviews: {
      eyebrow: "Avis",
      title: "Ce qu'en disent nos clientes",
      description:
        "Les avis sont publiés après vérification du rendez-vous correspondant.",
    },
    faq: {
      eyebrow: "Questions fréquentes",
      title: "Tout savoir avant votre rendez-vous",
      cta: "Voir toutes les questions",
    },
    finalCta: {
      title: "Votre beauté, notre passion.",
      description:
        "Choisissez votre prestation, votre date et votre créneau. Locksee vous confirme votre rendez-vous.",
      cta: "Réserver mon rendez-vous",
    },
  },

  activitiesPage: {
    eyebrow: "Nos prestations",
    title: "Toutes les prestations",
    description:
      "Installation de micro locks, sisterlocks et dreadlocks, resserrage, réparation, soins et conseils personnalisés.",
    empty: "Aucune prestation n'est publiée pour le moment.",
  },

  activity: {
    overview: "La prestation",
    gallery: "Réalisations",
    practical: "Informations pratiques",
    included: "Ce qui est compris",
    toBring: "Avant de venir",
    goodToKnow: "Bon à savoir",
    availability: "Disponibilités",
    reviews: "Avis",
    faq: "Questions fréquentes",
    related: "Autres prestations",
    bookCta: "Réserver cette prestation",
    durationLabel: "Durée",
    capacityLabel: "Jusqu'à",
    capacitySuffix: "personnes",
    minParticipants: "Minimum",
    meetingPoint: "Lieu",
    view360: "Vue 360°",
    checkAvailability: "Voir les disponibilités",
    pricesTitle: "Tarif",
  },

  galleryPage: {
    eyebrow: "Réalisations",
    title: "Nos réalisations",
    description: "Micro locks, sisterlocks et dreadlocks réalisées par Locksee.",
    filterAll: "Tout",
    empty: "Aucune photo n'est encore publiée.",
    emptyBody: "Les photos seront ajoutées dès qu'elles auront été fournies.",
    openImage: "Agrandir l'image",
    previousImage: "Image précédente",
    nextImage: "Image suivante",
    videosTitle: "En vidéo",
    videosDescription: "Poses, resserrages et réparations, filmés au salon et chez les clientes.",
    photosTitle: "En photo",
  },

  aboutPage: {
    eyebrow: "Locksee",
    title: "Locks By Locksee",
    intro:
      "Locksee pose et entretient les locks : micro locks, sisterlocks, dreadlocks, resserrage, réparation et soins. Elle vous reçoit à Cité Fadia, à Dakar, et se déplace à domicile.",
    approachTitle: "Sa façon de travailler",
    approach: [
      "Un diagnostic de vos cheveux avant toute pose, pour choisir la technique qui vous convient.",
      "Le temps nécessaire pour chaque prestation, sans enchaîner les clientes au détriment du résultat.",
      "Des conseils d'entretien adaptés, et un suivi d'un rendez-vous à l'autre.",
    ],
    locationTitle: "Où nous trouver",
    contactTitle: "Nous joindre",
  },

  faqPage: {
    eyebrow: "FAQ",
    title: "Questions fréquentes",
    description:
      "Réservation, durée des poses, entretien, paiement : les réponses aux questions les plus fréquentes.",
    items: [
      {
        question: "Combien de temps dure une pose de locks ?",
        answer:
          "Cela dépend de la technique, de la longueur et de la densité de vos cheveux. Une pose de micro locks ou de sisterlocks occupe en général la journée, parfois deux séances. La durée de chaque prestation est indiquée sur sa page.",
      },
      {
        question: "Comment se passe la confirmation ?",
        answer:
          "Votre créneau est bloqué dès la réservation, et vous recevez une référence du type LBL-XXXXXX. Locksee valide ensuite chaque rendez-vous et vous le confirme par e-mail ; elle vous contacte si un détail doit être précisé.",
      },
      {
        question: "Faut-il payer à l'avance ?",
        /* Paiement en ligne en pause : à reformuler (acompte Wave / Orange Money)
           le jour où il est activé — voir docs/PAIEMENT-EN-LIGNE.md. */
        answer:
          "Non. Vous réglez au salon, le jour de votre rendez-vous. Votre créneau est bloqué dès la réservation, puis Locksee vous confirme le rendez-vous par e-mail.",
      },
      {
        question: "Puis-je modifier ou annuler mon rendez-vous ?",
        answer:
          "Oui. Contactez-nous avec votre référence : Locksee déplace ou annule le rendez-vous selon les conditions en vigueur.",
      },
      {
        question: "À quelle fréquence faut-il faire un resserrage ?",
        answer:
          "En général toutes les 4 à 6 semaines, selon la pousse et la technique. Si vous l'acceptez en réservant, le site vous envoie un rappel par e-mail au bon moment.",
      },
      {
        question: "Locksee se déplace-t-elle à domicile ?",
        answer:
          "Oui, le déplacement est possible. Précisez-le dans votre message au moment de réserver, ou écrivez-nous sur WhatsApp.",
      },
      {
        question: "Mes cheveux sont-ils assez longs pour des locks ?",
        answer:
          "Envoyez une photo de vos cheveux sur WhatsApp ou réservez un conseil personnalisé : Locksee vous dira quelle technique est possible.",
      },
    ],
  },

  contactPage: {
    eyebrow: "Contact",
    title: "Parlons de vos locks",
    description:
      "Une question sur une prestation, un déplacement à domicile, un horaire particulier ? Écrivez-nous.",
    directTitle: "Nous joindre directement",
    bookingTitle: "Vous voulez simplement réserver ?",
    bookingBody:
      "La réservation en ligne prend une minute et vous montre les créneaux réellement libres.",
    infoPending:
      "Les coordonnées seront affichées dès qu'elles auront été communiquées.",
  },

  termsPage: {
    eyebrow: "Conditions",
    title: "Conditions de réservation",
    description:
      "Comment un rendez-vous est enregistré, confirmé et réglé, et ce que nous faisons de vos informations.",
    incompleteTitle: "Document en cours de rédaction",
    incompleteBody:
      "Les sections signalées ci-dessous relèvent de décisions de Locksee et ne sont pas encore arrêtées. Rien n'y a été écrit à sa place. Pour une question sur une annulation ou un acompte, contactez-nous directement.",
    sectionPending: "Cette section n'est pas encore rédigée.",
    sectionPartial:
      "Ce qui précède décrit le service tel qu'il fonctionne ; des précisions restent à apporter à cette section.",
    tocPending: "non rédigée",
    tocPartial: "à préciser",
    revisionLabel: "Version",
    noRevision:
      "Ce document n'a pas encore de version arrêtée : seules les sections rédigées ci-dessus décrivent le service tel qu'il fonctionne aujourd'hui.",
    contactCta: "Nous contacter",
  },

  booking: {
    title: "Réservez votre rendez-vous",
    stepLabel: "Étape",
    stepOf: "sur",
    steps: {
      activity: "Prestation",
      date: "Date",
      time: "Horaire",
      participants: "Personnes",
      options: "Options",
      details: "Vos informations",
      summary: "Récapitulatif",
      payment: "Paiement",
    },
    questions: {
      activity: "Quelle prestation souhaitez-vous ?",
      date: "Quand souhaitez-vous venir ?",
      time: "À quelle heure ?",
      formula: "Quelle formule souhaitez-vous ?",
      participants: "Combien serez-vous ?",
      options: "Souhaitez-vous ajouter quelque chose ?",
      details: "Comment vous joindre ?",
      summary: "Tout est correct ?",
      payment: "Comment souhaitez-vous régler ?",
    },
    hints: {
      date: "Seuls les jours où la prestation tient entièrement dans l'agenda sont proposés.",
      time: "Les horaires déjà pris ne sont pas sélectionnables.",
      formula: "Le tarif dépend de la formule choisie.",
      participants: "Une réservation correspond à une personne.",
      options: "Aucune option n'est obligatoire.",
      details: "Ces informations servent uniquement à gérer votre rendez-vous.",
      paymentOnSite:
        "Vous réglez au salon, le jour du rendez-vous. Votre créneau est bloqué dès maintenant, puis Locksee vous confirme le rendez-vous par e-mail.",
      payment:
        "En ligne, vous ne réglez qu'un acompte (30 % du tarif) par Wave ou Orange Money ; le reste se règle au salon. Le paiement au salon reste possible : votre créneau est bloqué dans tous les cas, puis Locksee confirme votre rendez-vous.",
    },
    fields: {
      firstName: "Prénom",
      lastName: "Nom",
      phone: "Téléphone (WhatsApp de préférence)",
      phoneHint: "Ex. +221 77 123 45 67",
      email: "E-mail",
      emailHint: "Pour recevoir votre confirmation et vos rappels",
      country: "Pays",
      language: "Langue",
      notes: "Message (facultatif)",
      notesPlaceholder:
        "Longueur de vos cheveux, première pose, question pour Locksee…",
      reminderOptIn:
        "Me prévenir par e-mail quand mon prochain resserrage approche (un seul message par prestation).",
    },
    place: {
      title: "Où souhaitez-vous être coiffée ?",
      salon: "Au salon",
      salonHint: "Cité Fadia, Dakar",
      home: "À domicile",
      homeHint: "Locksee se déplace chez vous, frais selon votre quartier.",
      zone: "Votre quartier",
      zonePlaceholder: "Choisissez votre zone",
      address: "Adresse et repère",
      addressPlaceholder: "Ex. Villa 12, après la pharmacie, portail noir",
      travelHint:
        "Le trajet de Locksee est compté dans l'agenda : certains horaires ne sont possibles qu'au salon.",
    },
    summary: {
      title: "Votre rendez-vous",
      place: "Lieu",
      travelFee: "Déplacement",
      activity: "Prestation",
      date: "Date",
      time: "Horaire",
      participants: "Personnes",
      formula: "Formule",
      options: "Options",
      customer: "Cliente",
      total: "Total",
      totalPending: "Le montant exact vous sera confirmé par Locksee.",
      depositDue: "Acompte à régler en ligne",
      depositPaid: "Acompte réglé",
      remaining: "Reste à régler au salon",
      edit: "Modifier",
    },
    payment: {
      onSite: "Payer au salon",
      onSiteDescription:
        "Vous réglez le jour du rendez-vous. Votre créneau est bloqué dès maintenant.",
      wave: "Wave",
      waveDescription:
        "Acompte réglé depuis votre application Wave, le reste au salon. Numéro de mobile sénégalais requis.",
      orangeMoney: "Orange Money",
      orangeMoneyDescription:
        "Acompte réglé par QR code (Max It ou Orange Money), le reste au salon.",
      unavailable: "Bientôt disponible",
      unavailableDescription:
        "Ce moyen de paiement sera activé dès la configuration du compte marchand.",
      phoneNotEligible:
        "Wave exige un numéro de mobile sénégalais. Choisissez Orange Money ou le paiement au salon.",
      methodUnavailable:
        "Ce moyen de paiement n'est pas disponible pour cette réservation. Choisissez le paiement au salon.",
      providerError:
        "Le paiement n'a pas pu être lancé. Réessayez dans un instant ou choisissez le paiement au salon.",
      submit: "Confirmer mon rendez-vous",
      submitting: "Confirmation en cours…",
    },
    validation: {
      activityRequired: "Choisissez une prestation.",
      formulaRequired: "Choisissez une formule.",
      dateRequired: "Choisissez une date.",
      timeRequired: "Choisissez un horaire.",
      participantsMin: "Au moins une personne est nécessaire.",
      participantsMax: "Ce créneau ne peut pas accueillir autant de personnes.",
      firstNameRequired: "Indiquez votre prénom.",
      lastNameRequired: "Indiquez votre nom.",
      emailInvalid: "Cette adresse e-mail semble incorrecte.",
      phoneInvalid: "Ce numéro de téléphone semble incorrect.",
      countryRequired: "Indiquez votre pays.",
      zoneRequired: "Choisissez votre quartier.",
      addressRequired: "Indiquez votre adresse et un repère.",
      slotUnavailable:
        "Ce créneau vient d'être pris. Choisissez-en un autre, s'il vous plaît.",
      generic: "La réservation n'a pas pu être enregistrée. Réessayez.",
      rateLimited: "Trop de tentatives. Patientez un instant avant de réessayer.",
    },
    confirmation: {
      title: "Votre rendez-vous est confirmé.",
      subtitle: "Locksee vous attend.",
      pendingTitle: "Votre demande est envoyée.",
      pendingSubtitle:
        "Votre créneau est bloqué. Locksee valide votre rendez-vous et vous le confirme par e-mail.",
      reference: "Référence",
      keepReference:
        "Conservez cette référence : elle permet de retrouver votre rendez-vous.",
      whatNext: "Prochaines étapes",
      instructions: [
        "Arrivez à l'heure : la durée de la prestation est réservée pour vous.",
        "Venez les cheveux propres et sans produit, sauf consigne contraire de Locksee.",
        "Un empêchement ? Prévenez-nous au plus tôt sur WhatsApp.",
      ],
      locationTitle: "Lieu",
      locationPending:
        "L'adresse précise du salon vous sera communiquée par Locksee.",
      addToCalendar: "Ajouter au calendrier",
      backHome: "Retour à l'accueil",
      notFoundTitle: "Rendez-vous introuvable",
      notFoundBody:
        "Cette référence ne correspond à aucun rendez-vous. Vérifiez le lien reçu ou contactez-nous.",
    },
  },

  /* ------------------------------------------------------------------------ */
  /*  RÈGLEMENT EN LIGNE                                                       */
  /* ------------------------------------------------------------------------ */
  payment: {
    title: "Réglez votre acompte",
    subtitle:
      "Votre créneau est retenu le temps du paiement. Dès l'acompte reçu, Locksee valide votre rendez-vous.",
    holdNotice:
      "Votre créneau n'est définitivement bloqué qu'une fois l'acompte reçu. Le reste se règle au salon.",
    reference: "Référence",

    waveScanTitle: "Sur ordinateur : scannez avec votre téléphone",
    waveScan:
      "Ouvrez l'application Wave (ou l'appareil photo) sur votre téléphone et scannez ce code. Validez le paiement dans Wave : cette page passera seule à la confirmation.",
    waveQrAlt: "QR code de paiement Wave",
    waveMobileTitle: "Sur téléphone",
    waveMobileSteps:
      "Appuyez sur « Payer avec Wave ». La page Wave s'ouvre : confirmez la demande, puis validez dans l'application Wave avec votre code secret. Revenez ensuite sur cette page, la confirmation s'affiche automatiquement.",
    payWithWave: "Payer avec Wave",
    openCheckout: "Payer maintenant",
    newTabNotice:
      "Le paiement s'ouvre dans un nouvel onglet. Laissez cette page ouverte : elle se met à jour toute seule.",
    scanQr: "Scannez ce QR code avec Max It ou Orange Money.",
    qrAlt: "QR code de paiement Orange Money",
    openApp: "Ou ouvrez directement votre application :",
    validFor: "Valable encore",
    waiting: "En attente de la confirmation du paiement…",
    checkNow: "Vérifier",
    checking: "Vérification…",

    paidTitle: "Paiement reçu",
    paidBody: "Nous vous redirigeons vers votre confirmation.",
    cancelledTitle: "Paiement interrompu",
    cancelledBody:
      "Rien n'a été débité. Vous pouvez relancer le paiement ci-dessous.",
    expiredTitle: "Délai de paiement dépassé",
    expiredBody:
      "La demande de paiement a expiré. Relancez-la pour obtenir un nouveau code.",
    failedTitle: "Le paiement n'a pas abouti",
    failedBody:
      "Aucun montant n'a été débité. Vous pouvez réessayer ci-dessous.",
    retry: "Relancer le paiement",
    retrying: "Relance en cours…",
    retryFailed:
      "La relance a échoué. Réessayez dans un instant, ou contactez-nous.",
    bookingClosed:
      "Ce rendez-vous n'est plus en attente de paiement. Contactez-nous ou réservez un nouveau créneau.",

    closedTitle: "Ce rendez-vous a été annulé",
    closedBody:
      "Le paiement n'a pas été reçu dans le délai imparti et le créneau a été libéré. Vous pouvez réserver à nouveau.",
    bookAgain: "Réserver un créneau",

    helpTitle: "Un problème pour payer ?",
    helpBody:
      "Écrivez-nous : Locksee confirme votre rendez-vous manuellement et vous réglez au salon.",
    backToBooking: "Retour à la réservation",
  },

  availability: {
    title: "Disponibilités",
    selectDate: "Choisir une date",
    today: "Aujourd'hui",
    tomorrow: "Demain",
    available: "Disponible",
    full: "Pris",
    closed: "Fermé",
    past: "Passé",
    blocked: "Indisponible",
    placesLeft: "places restantes",
    onePlaceLeft: "1 place restante",
    noSlots: "Aucun horaire libre ce jour-là",
    noSlotsBody:
      "Essayez une autre date : les poses longues ne tiennent que sur une journée libre.",
    loadError: "Impossible de charger les disponibilités.",
    previousMonth: "Mois précédent",
    nextMonth: "Mois suivant",
    weekdays: ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"],
    months: [
      "Janvier",
      "Février",
      "Mars",
      "Avril",
      "Mai",
      "Juin",
      "Juillet",
      "Août",
      "Septembre",
      "Octobre",
      "Novembre",
      "Décembre",
    ],
  },

  feedback: {
    eyebrow: "Votre avis",
    title: "Comment s'est passé votre rendez-vous ?",
    description:
      "Votre retour aide Locksee à toujours mieux vous accueillir. Deux minutes suffisent.",
    ratingLabel: "Votre note",
    ratingHint: "1 = décevant, 5 = excellent",
    commentLabel: "Votre commentaire",
    commentPlaceholder: "Ce qui vous a plu, ce qui peut être amélioré…",
    consentLabel:
      "J'autorise Locks By Locksee à publier ce commentaire sur son site.",
    submit: "Envoyer mon retour",
    submitting: "Envoi…",
    thanksTitle: "Merci pour votre retour.",
    thanksBody: "Il est transmis directement à Locksee.",
    googleTitle: "Partager mon expérience sur Google",
    googleBody:
      "Si vous êtes satisfaite, un avis public aide beaucoup un salon indépendant. Le contenu de votre avis vous appartient entièrement.",
    googleCta: "Partager mon expérience sur Google",
    googlePending: "Le lien vers la fiche Google sera actif dès sa configuration.",
    invalidTitle: "Lien invalide ou expiré",
    invalidBody:
      "Ce lien n'est plus valide. Contactez-nous si vous souhaitez nous écrire.",
    alreadyTitle: "Retour déjà enregistré",
    alreadyBody: "Merci, nous avons bien reçu votre avis pour ce rendez-vous.",
  },

  reviews: {
    empty: "Aucun avis publié pour le moment.",
    emptyBody:
      "Les avis apparaissent ici après vérification du rendez-vous correspondant.",
    ratingOf: "sur 5",
    verified: "Rendez-vous vérifié",
  },

  states: {
    loading: "Chargement en cours",
    errorTitle: "Une erreur est survenue",
    errorBody: "Le contenu n'a pas pu être chargé. Vérifiez votre connexion.",
    networkTitle: "Connexion interrompue",
    networkBody: "Vérifiez votre connexion internet, puis réessayez.",
    serverTitle: "Service momentanément indisponible",
    serverBody: "Le site rencontre un problème. Réessayez dans quelques instants.",
    notFoundTitle: "Page introuvable",
    notFoundBody: "Cette page n'existe pas ou a été déplacée.",
    notFoundCta: "Retour à l'accueil",
    paymentErrorTitle: "Le paiement n'a pas abouti",
    paymentErrorBody:
      "Aucun montant n'a été débité. Vous pouvez réessayer ou choisir le paiement au salon.",
    emptyBookings: "Aucun rendez-vous",
    emptyActivities: "Aucune prestation",
  },

  footer: {
    tagline: "Pose et entretien de locks à Cité Fadia, Dakar. Déplacement possible.",
    exploreTitle: "Découvrir",
    infoTitle: "Informations",
    contactTitle: "Contact",
    languageTitle: "Langue",
    socialTitle: "Suivez-nous",
    socialLinkLabel: "Locks By Locksee sur {network} (nouvel onglet)",
    rights: "Tous droits réservés.",
    terms: "Conditions de réservation",
    dataNotice: "Certaines informations pratiques seront complétées prochainement.",
  },

  seo: {
    home: {
      title: "Locks By Locksee — micro locks, sisterlocks et dreadlocks à Dakar",
      description:
        "Pose de micro locks, sisterlocks et dreadlocks, resserrage, réparation et soins à Cité Fadia, Dakar. Déplacement possible. Réservation en ligne.",
    },
    activities: {
      title: "Prestations — pose et entretien de locks à Dakar",
      description:
        "Micro locks, sisterlocks, dreadlocks, resserrage, réparation, soins et conseils : durée, tarif et réservation en ligne.",
    },
    gallery: {
      title: "Réalisations — locks par Locksee",
      description: "Micro locks, sisterlocks et dreadlocks réalisées par Locks By Locksee à Dakar.",
    },
    about: {
      title: "Locksee — locticienne à Cité Fadia, Dakar",
      description:
        "Qui est Locksee, comment elle travaille et où la trouver à Dakar.",
    },
    faq: {
      title: "FAQ — locks, resserrage et rendez-vous",
      description:
        "Durée des poses, fréquence du resserrage, déplacement à domicile, paiement : les réponses aux questions fréquentes.",
    },
    contact: {
      title: "Contact — Locks By Locksee",
      description:
        "Contactez Locks By Locksee pour un rendez-vous, un déplacement à domicile ou une question sur vos locks.",
    },
    booking: {
      title: "Réserver un rendez-vous — Locks By Locksee",
      description:
        "Choisissez votre prestation, votre date et votre horaire. Réservation en ligne en une minute.",
    },
  },

  /**
   * Contenu éditorial des prestations, indexé par slug (src/config/activities.ts).
   * Les durées et les tarifs n'apparaissent pas ici : ils viennent de la
   * configuration, modifiable depuis l'administration.
   */
  activityContent: {
    "micro-locks": {
      title: "Installation Micro Locks",
      tagline: "Des locks fines, légères et naturelles.",
      shortDescription:
        "Des locks très fines posées une à une sur vos cheveux naturels, pour un rendu discret et une grande liberté de coiffage.",
      longDescription: [
        "Les micro locks sont des locks de petit diamètre, posées une à une sur l'ensemble de la chevelure. Elles se coiffent presque comme des cheveux libres : attachées, relevées, ondulées.",
        "La pose est longue et minutieuse : prévoyez la journée, parfois deux séances selon la longueur et la densité de vos cheveux. Un conseil préalable permet d'estimer la durée et le nombre de locks.",
      ],
      included: [
        "Diagnostic de vos cheveux avant la pose",
        "Pose complète des micro locks",
        "Conseils d'entretien pour les premières semaines",
      ],
      toBring: [
        "Cheveux lavés et sans produit, sauf consigne contraire",
        "De quoi patienter : la séance est longue",
        "Vos photos d'inspiration",
      ],
      goodToKnow: [
        "Le premier resserrage se fait en général 4 à 6 semaines après la pose.",
        "Si la pose demande une deuxième séance, Locksee la fixe avec vous.",
      ],
      faq: [
        {
          question: "Combien de temps dure la pose ?",
          answer:
            "Comptez une journée, parfois deux séances pour des cheveux longs ou très denses. Le conseil personnalisé permet d'estimer la durée avant de réserver.",
        },
        {
          question: "Mes cheveux sont-ils assez longs ?",
          answer:
            "Envoyez une photo de vos cheveux sur WhatsApp ou réservez un conseil : Locksee vous dit si la pose est possible.",
        },
      ],
      seo: {
        title: "Installation de micro locks à Dakar — Locks By Locksee",
        description:
          "Pose de micro locks à Cité Fadia, Dakar : locks fines posées une à une sur cheveux naturels, conseils d'entretien. Réservation en ligne.",
      },
    },
    sisterlocks: {
      title: "Installation Sisterlocks",
      tagline: "Des locks fines, souples et régulières.",
      shortDescription:
        "Des locks fines et régulières, réalisées avec un outil spécifique, pour un rendu soigné et durable.",
      longDescription: [
        "Les sisterlocks sont des locks très fines, réalisées avec un outil dédié qui forme chaque lock sans produit. Elles offrent un rendu régulier, souple et léger.",
        "C'est une prestation de longue durée : prévoyez la journée, parfois plusieurs séances. Le conseil préalable permet de définir la taille des locks et d'estimer la durée.",
      ],
      included: [
        "Diagnostic de vos cheveux avant la pose",
        "Pose complète des sisterlocks",
        "Conseils d'entretien adaptés",
      ],
      toBring: [
        "Cheveux lavés et sans produit, sauf consigne contraire",
        "De quoi patienter : la séance est longue",
      ],
      goodToKnow: [
        "Un resserrage régulier garde des racines nettes, en général toutes les 4 à 6 semaines.",
        "Si la pose demande plusieurs séances, Locksee les fixe avec vous.",
      ],
      faq: [
        {
          question: "Quelle différence avec les micro locks ?",
          answer:
            "Les deux sont fines. Les sisterlocks sont réalisées avec un outil spécifique et un quadrillage précis, ce qui donne un rendu très régulier. Locksee vous conseille selon vos cheveux et l'entretien que vous souhaitez.",
        },
      ],
      seo: {
        title: "Installation de sisterlocks à Dakar — Locks By Locksee",
        description:
          "Pose de sisterlocks à Cité Fadia, Dakar : locks fines et régulières, conseils d'entretien. Réservation en ligne.",
      },
    },
    dreadlocks: {
      title: "Installation Dreadlocks",
      tagline: "Des locks nettes, au diamètre qui vous ressemble.",
      shortDescription:
        "Des locks classiques, nettes et régulières, adaptées à votre texture et au volume que vous recherchez.",
      longDescription: [
        "Les dreadlocks ont un diamètre plus large que les micro locks et les sisterlocks. Leur pose est plus rapide, et elles demandent peu de coiffage au quotidien.",
        "Locksee définit avec vous la taille des locks et la séparation, pour un résultat régulier qui évoluera harmonieusement.",
      ],
      included: [
        "Choix de la taille et du quadrillage",
        "Pose complète",
        "Conseils d'entretien",
      ],
      toBring: ["Cheveux lavés et sans produit, sauf consigne contraire"],
      goodToKnow: [
        "Le premier resserrage se fait en général 4 à 6 semaines après la pose.",
      ],
      faq: [
        {
          question: "Combien de temps dure la pose ?",
          answer:
            "Moins qu'une pose de micro locks : la durée indiquée sur cette page est bloquée dans l'agenda. Elle peut varier selon la longueur de vos cheveux.",
        },
      ],
      seo: {
        title: "Installation de dreadlocks à Dakar — Locks By Locksee",
        description:
          "Pose de dreadlocks à Cité Fadia, Dakar : locks nettes et régulières, adaptées à votre texture. Réservation en ligne.",
      },
    },
    resserrage: {
      title: "Resserrage des locks",
      tagline: "Des racines nettes, des locks solides.",
      shortDescription:
        "Le resserrage des racines, toutes les 4 à 6 semaines, pour garder des locks propres et bien formées.",
      longDescription: [
        "En poussant, les cheveux forment des racines libres à la base de chaque lock. Le resserrage les intègre à la lock, pour un rendu net et des locks qui restent solides.",
        "À chaque passage, Locksee vérifie l'état de vos locks et vous conseille sur l'entretien jusqu'au rendez-vous suivant.",
      ],
      included: [
        "Resserrage de toutes les racines",
        "Vérification de l'état des locks",
        "Conseils d'entretien",
      ],
      toBring: ["Cheveux lavés et sans produit, sauf consigne contraire"],
      goodToKnow: [
        "En réservant, vous pouvez demander un rappel par e-mail pour le resserrage suivant.",
        "Des locks abîmées entre deux resserrages se réparent : voir la prestation Réparation.",
      ],
      faq: [
        {
          question: "À quelle fréquence ?",
          answer:
            "En général toutes les 4 à 6 semaines, selon la pousse et la technique. Trop fréquent, le resserrage fragilise les racines ; trop espacé, il devient plus long.",
        },
      ],
      seo: {
        title: "Resserrage de locks à Dakar — Locks By Locksee",
        description:
          "Resserrage de micro locks, sisterlocks et dreadlocks à Cité Fadia, Dakar, avec rappel par e-mail pour le suivant. Réservation en ligne.",
      },
    },
    reparation: {
      title: "Réparation des locks",
      tagline: "Réparer sans tout refaire.",
      shortDescription:
        "Locks cassées, amincies ou fusionnées : Locksee les répare pour qu'elles retrouvent leur tenue.",
      longDescription: [
        "Une lock peut s'amincir à la base, se casser ou se fondre avec sa voisine. La réparer évite qu'elle ne s'abîme davantage.",
        "Locksee évalue chaque lock concernée et vous indique ce qui peut être réparé en une séance.",
      ],
      included: ["Diagnostic des locks abîmées", "Réparation", "Conseils pour éviter que cela se reproduise"],
      toBring: ["Une photo des locks concernées, si possible, envoyée à l'avance sur WhatsApp"],
      goodToKnow: [
        "Si beaucoup de locks sont concernées, une seconde séance peut être nécessaire.",
      ],
      faq: [
        {
          question: "Mes locks ne sont pas faites par Locksee, est-ce possible ?",
          answer:
            "Oui. Envoyez une photo sur WhatsApp avant de réserver : Locksee vous dira ce qui est réparable.",
        },
      ],
      seo: {
        title: "Réparation de locks à Dakar — Locks By Locksee",
        description:
          "Réparation de locks cassées, amincies ou fusionnées à Cité Fadia, Dakar. Réservation en ligne.",
      },
    },
    soins: {
      title: "Entretien & soins des locks",
      tagline: "Des locks propres, un cuir chevelu sain.",
      shortDescription:
        "Lavage, soin et hydratation du cuir chevelu, pour des locks propres et légères.",
      longDescription: [
        "Des locks bien entretenues commencent par un cuir chevelu sain. Le soin comprend un lavage adapté aux locks et l'hydratation du cuir chevelu.",
        "C'est aussi l'occasion de faire le point sur votre routine d'entretien à la maison.",
      ],
      included: ["Lavage adapté aux locks", "Soin et hydratation du cuir chevelu", "Conseils de routine"],
      toBring: [],
      goodToKnow: [
        "Le soin peut précéder un resserrage : réservez les deux prestations à la suite.",
      ],
      faq: [
        {
          question: "Peut-on laver ses locks soi-même ?",
          answer:
            "Oui, avec les bons gestes et les bons produits. Locksee vous les explique pendant le soin.",
        },
      ],
      seo: {
        title: "Entretien et soins des locks à Dakar — Locks By Locksee",
        description:
          "Lavage, soin et hydratation du cuir chevelu pour locks à Cité Fadia, Dakar. Réservation en ligne.",
      },
    },
    conseil: {
      title: "Conseil personnalisé",
      tagline: "Choisir la bonne technique pour vos cheveux.",
      shortDescription:
        "Un diagnostic de vos cheveux et un échange sur vos envies, pour choisir la technique et la taille de locks qui vous conviennent.",
      longDescription: [
        "Micro locks, sisterlocks ou dreadlocks ? Le choix dépend de vos cheveux, du rendu souhaité et du temps d'entretien que vous voulez y consacrer.",
        "Pendant le conseil, Locksee examine vos cheveux, répond à vos questions et estime la durée d'une éventuelle pose.",
      ],
      included: ["Diagnostic de vos cheveux", "Recommandation de technique", "Estimation de la durée de pose"],
      toBring: ["Vos photos d'inspiration", "Vos questions"],
      goodToKnow: ["Idéal avant une première pose."],
      faq: [
        {
          question: "Le conseil engage-t-il à faire une pose ?",
          answer: "Non. Vous repartez avec une recommandation et décidez ensuite.",
        },
      ],
      seo: {
        title: "Conseil personnalisé locks à Dakar — Locks By Locksee",
        description:
          "Diagnostic de vos cheveux et conseil pour choisir entre micro locks, sisterlocks et dreadlocks à Cité Fadia, Dakar.",
      },
    },
  },

  options: {},
} as const;

export default fr;
