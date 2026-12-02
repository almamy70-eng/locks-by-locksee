# Notifications

## Principe

`NotificationService` (`src/features/notifications/service.ts`) ne connaît aucun
fournisseur. Il reçoit un message et le distribue aux canaux configurés.

Trois garanties :

1. **Un canal non configuré est ignoré proprement** et tracé avec le statut
   `SKIPPED`. Il ne provoque aucune erreur.
2. **Une notification en échec n'annule jamais une réservation.** La réservation
   est enregistrée d'abord ; les messages partent ensuite.
3. **Aucun message n'est perdu.** Tant qu'aucun fournisseur réel n'est branché,
   le canal `log` écrit le message dans les journaux du serveur.

---

## État actuel

| Canal | Statut | Variables |
| --- | --- | --- |
| `log` | ✅ Actif | — |
| `email` | ✅ **Resend** — implémenté | `EMAIL_API_KEY`, `EMAIL_FROM`, `EMAIL_REPLY_TO` |
| `sms` | ⏳ Adaptateur à écrire | `SMS_API_KEY` |
| `whatsapp` | ⏳ Adaptateur à écrire | `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID` |

Le tableau de bord signale explicitement au propriétaire que les confirmations
sont enregistrées mais pas encore envoyées, tant qu'aucun canal réel n'est actif.

---

## Messages

Gabarits : `src/features/notifications/templates.ts`. Ils sont indépendants du
canal : le même corps alimente e-mail, SMS et WhatsApp.

| Gabarit | Déclencheur | Destinataire |
| --- | --- | --- |
| `booking_confirmed` | Réservation créée | Client |
| `admin_new_booking` | Réservation créée | Propriétaire |
| `booking_cancelled` | Annulation | Client |
| `booking_reminder` | Avant la sortie (à planifier) | Client |
| `feedback_request` | Sortie marquée terminée | Client |

Les messages sont rendus dans la langue choisie par le client à la réservation.
Ils ne contiennent que des données réelles : si l'adresse du point de rendez-vous
n'est pas configurée, le message le dit au lieu d'inventer un lieu.

---

## Brancher un fournisseur

Un adaptateur fait une vingtaine de lignes. Exemple pour l'e-mail, dans
`src/features/notifications/service.ts` :

```ts
const emailAdapter: NotificationChannelAdapter = {
  channel: "email",
  isConfigured: () => Boolean(process.env.EMAIL_API_KEY && process.env.EMAIL_FROM),

  async send(message) {
    const response = await fetch("https://api.<fournisseur>.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.EMAIL_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: message.to,
        subject: message.subject,
        text: message.body,
      }),
    });

    if (!response.ok) {
      return { ok: false, error: `email_${response.status}` };
    }
    return { ok: true };
  },
};
```

Rien d'autre à modifier : dès que `isConfigured()` renvoie `true`, le canal entre
dans la rotation.

### Resend — mise en service

> **Locks By Locksee : compte Resend à part.** Le forfait gratuit plafonne à
> 3 domaines et ceux du compte existant sont déjà pris par d'autres clients.
> Un compte dédié (gratuit : 3 000 e-mails/mois, 100/jour) isole aussi la clé
> et la réputation d'envoi.

1. Créer un compte sur [resend.com](https://resend.com).
2. **Vérifier le domaine** (Domains → Add Domain), puis ajouter chez le
   registrar les enregistrements DNS proposés — SPF, DKIM et DMARC. C'est
   l'étape qui décide si les messages arrivent en boîte de réception ou en
   indésirables. Sans domaine vérifié, chaque envoi échoue en 403.
3. Créer une clé (API Keys) et renseigner :

```
EMAIL_API_KEY=re_xxxxxxxxxxxx
EMAIL_FROM=Les Roses du Lac <reservations@votre-domaine>
EMAIL_REPLY_TO=contact@votre-domaine
```

`EMAIL_REPLY_TO` est facultatif mais recommandé : c'est là qu'arrivent les
réponses des clients, qui répondent volontiers à une confirmation.

L'appel se fait en HTTP direct, sans SDK : une dépendance de moins à maintenir
et à auditer. Le corps part en texte brut — lisible partout, y compris en
connexion faible, et mieux traité par les filtres anti-spam qu'un HTML chargé.

Délai borné à 10 secondes : une API qui ne répond pas ne doit pas retenir la
requête de réservation. Et aucune erreur n'est propagée — une confirmation qui
ne part pas n'annule jamais une réservation déjà enregistrée ; l'échec est
tracé avec son motif.

### Rappels — la veille et le resserrage

Envoyés par la tâche horaire `/api/cron/feedback` (étapes 4 et 5), choix faits
dans `src/features/reminders/select.ts` (testé : `npm test`).

| Message | Gabarit | Qui | Quand |
| --- | --- | --- | --- |
| Rappel de la veille | `booking_reminder` | Rendez-vous confirmé avec e-mail | Dès 9 h la veille, une seule fois |
| Relance resserrage | `retwist_reminder` | Cliente ayant coché la case en réservant | `retwistAfterDays` jours après sa dernière prestation, sans RDV à venir, une fois par prestation, jamais au-delà de 30 jours de retard |

La relance ne concerne que les prestations portant `retwistAfterDays` dans
`src/config/activities.ts`. La case d'accord n'apparaît que pour elles, et
n'est jamais cochée d'avance. Une réservation saisie par téléphone ne porte
pas d'accord : pas de relance.

Sans canal configuré, rien n'est marqué envoyé : le message repart au passage
suivant, une fois `EMAIL_API_KEY` renseignée.

### Le logo voyage avec le message

Le logo n'est pas chargé depuis une URL, il est **joint au message** et
référencé par `cid:` dans le HTML.

La raison est concrète : un e-mail qui pointe une image distante suppose que le
site soit en ligne ET joignable. Tant que ce n'est pas le cas, le destinataire
voit un carré vide. Et même après la mise en ligne, beaucoup de clients
bloquent les images distantes par défaut.

Joint au message, le logo s'affiche sans requête réseau et sans dépendre du
déploiement.

Il est stocké en base64 dans `src/features/notifications/logo-data.ts`. Pour le
régénérer après modification de `/api/email-logo` :

```bash
npm run email:logo
```

Le serveur doit tourner. Passez l'URL en argument si le port diffère :
`npm run email:logo -- http://localhost:3333/api/email-logo`.

Malgré cela, **aucune information n'est portée par une image** : le nom de
l'établissement reste du texte, le filet de couleur est une cellule de tableau,
les boutons sont des tableaux. Un e-mail dont les images sont bloquées reste
lisible et présentable.

### Aperçu des gabarits

`/api/email-preview?modele=booking_confirmed&langue=fr`, réservé au
propriétaire. Les six gabarits, en français et en anglais, avec une barre de
navigation. Un e-mail ne se vérifie pas en lisant son code.

Dans l'aperçu, le `cid:` du logo est remplacé à la volée par `/api/email-logo` :
un navigateur ne sait pas résoudre ce schéma, seul un client e-mail le fait.

### Choix de fournisseur

- **E-mail** : Resend, Brevo ou Amazon SES. Prévoir la configuration SPF/DKIM du
  domaine, sans laquelle les confirmations partent en indésirable.
- **SMS** : comparer les tarifs vers les numéros sénégalais ; les agrégateurs
  internationaux sont souvent plus chers que les acteurs régionaux.
- **WhatsApp** : WhatsApp Business Cloud API. Les messages sortants hors fenêtre
  de 24 h exigent des gabarits pré-approuvés par Meta — à anticiper.

---

## Demande d'avis après l'activité

Séquence : sortie terminée → demande d'avis → page de retour → invitation Google.

Deux déclenchements coexistent.

**Manuel** — dans l'administration, une réservation « Terminée » propose le
bouton « Demander un avis ». À utiliser pour un client qu'on veut relancer
soi-même.

**Automatique** — `GET /api/cron/feedback`, à appeler une fois par heure :

```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://votre-domaine/api/cron/feedback
```

À chaque passage : les sorties terminées passent en « Terminée », les clients
sortis depuis plus de 3 h reçoivent la demande, et ceux qui n'ont pas répondu
au bout de 3 jours reçoivent **une** relance — puis plus rien.

Réglages en tête de `src/app/api/cron/feedback/route.ts` :

| Constante | Valeur | Rôle |
| --- | --- | --- |
| `DELAY_HOURS` | 3 | Attente après la fin de la sortie |
| `REMINDER_DAYS` | 3 | Délai avant l'unique relance |
| `MAX_AGE_DAYS` | 14 | Au-delà, plus aucun message |
| `MAX_PER_RUN` | 40 | Plafond d'envois par passage |

**Quatre garde-fous, chacun pour une raison précise :**

1. *Un envoi déjà effectué est horodaté* (`feedbackRequestedAt`,
   `feedbackReminderAt`, écrits dans une mutation atomique). La tâche peut se
   rejouer autant de fois qu'on veut : le même message ne repart jamais.
2. *Rien n'est envoyé au-delà de `MAX_AGE_DAYS`.* Sans cette limite, la toute
   première exécution en production écrirait d'un coup à des mois de clients —
   la meilleure façon de finir en indésirable.
3. *Un plafond par passage* évite la même rafale pour une autre raison.
4. *Un client qui a déjà laissé son avis n'est plus sollicité.*

**Et surtout** : une demande n'est marquée comme envoyée que si un canal réel a
effectivement délivré le message. `NotificationService.dispatch()` renvoie
`true` uniquement dans ce cas — le canal `log` ne compte pas. Si Resend n'est
pas encore configuré, ou si l'envoi échoue, la réservation reste éligible et
sera reprise au passage suivant. Sans cette distinction, faire tourner la tâche
avant de configurer l'e-mail aurait marqué tous les clients comme « sollicités »
sans qu'aucun ne reçoive rien.

### Déontologie — non négociable

La page `/experience-feedback/:token` respecte trois règles :

- le lien Google n'apparaît **qu'après** l'envoi du retour ;
- il apparaît **quelle que soit la note** — rien ne filtre les clients mécontents
  vers un formulaire privé et les clients satisfaits vers Google ;
- aucune contrepartie, aucune incitation, aucune suggestion de contenu.

Le filtrage d'avis (« gating ») viole les règles de Google et peut entraîner la
suppression de la fiche établissement.

La publication d'un avis sur le site exige en outre le consentement explicite du
client **et** une validation manuelle du propriétaire, depuis l'écran
**Administration → Avis** (`/admin/avis`). Le texte du client n'y est jamais
modifiable : seulement publiable ou retirable.
