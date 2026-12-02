# Conditions de réservation — décisions à arrêter

> **Document généré.** Il est produit depuis `src/config/terms.ts` par
> `npm run terms:doc`. Ne pas le modifier à la main : modifier le modèle,
> puis relancer la commande.

À ce jour : **8 sections**, dont 3 rédigées et **1 complètes**. Il reste **29 décisions** à arrêter.

---

## Comment lire ce document

Les clauses qui **décrivent le fonctionnement du site** ont été rédigées :
ce que le tunnel demande, comment le montant est calculé, ce qui est envoyé
après une sortie, ce qui est conservé. Elles sont vérifiables dans le code
et n'engagent aucune politique commerciale.

Les clauses qui **engagent l'entreprise** sont vides. Un délai
d'annulation, un âge minimum ou une limite de responsabilité ne se devinent
pas : inventés, ils seraient opposables à l'exploitant sans qu'il les ait
choisis. Chacune est donc posée ici sous forme de questions.

Tant qu'une seule section reste incomplète, la page `/conditions` est
désindexée, affiche un avertissement et renvoie vers le contact. Cela se
relève tout seul : voir « Après validation » en fin de document.

---

## 1. Réservation et confirmation

*État : complète.*

**Texte en ligne aujourd'hui :**

> Un rendez-vous peut être pris en ligne sur ce site, par téléphone ou par WhatsApp. Il porte sur une prestation, une date et une heure de début.
>
> Chaque prestation occupe l'agenda pendant toute sa durée. Un rendez-vous n'est enregistré que si la prestation entière tient dans l'agenda au moment où vous le validez, sans chevaucher un autre rendez-vous ; sinon le créneau est refusé et aucune information n'est conservée.
>
> Chaque rendez-vous enregistré reçoit une référence de la forme LBL-A7K3P9 : conservez-la.
>
> Le montant dû est calculé par notre système à partir du tarif de la prestation choisie. Le montant affiché à l'étape de confirmation est celui qui vous sera demandé.
>
> Une demande en ligne bloque le créneau mais n'est pas encore un rendez-vous confirmé : Locksee valide chaque rendez-vous. Vous recevez un premier e-mail à l'enregistrement de la demande, puis un second quand Locksee confirme ou, le cas échéant, annule.
>
> Ces e-mails indiquent la prestation, la date, l'heure et le montant. Un rendez-vous pris par téléphone peut être enregistré sans adresse e-mail : la référence est alors communiquée de vive voix.
>
> Un rendez-vous pris par téléphone ou par WhatsApp est soumis aux mêmes conditions qu'un rendez-vous pris en ligne.

---

## 2. Modification et annulation

*État : à rédiger.*

**À décider :**

- [ ] Délai avant lequel un rendez-vous peut être déplacé (24 h, 48 h…).
- [ ] Délai avant lequel une annulation est acceptée, et ce qui s'applique au-delà.
- [ ] L'acompte versé en ligne est-il remboursable en cas d'annulation par la cliente, et dans quel délai ? (Si Locksee refuse ou annule, il est à rembourser.)
- [ ] Une pose sur plusieurs séances : comment s'annule ou se déplace la seconde ?
- [ ] Par quel canal une demande d'annulation est-elle recevable (téléphone, WhatsApp, e-mail) ?
- [ ] ATTENTION — la FAQ de ce site annonce déjà que Locksee « déplace ou annule le rendez-vous selon les conditions en vigueur ». Ces conditions sont celles de cette section : tant qu'elles sont vides, la FAQ renvoie à un texte qui n'existe pas.

---

## 3. Retard et absence

*État : à rédiger.*

**À décider :**

- [ ] Tolérance de retard avant que le rendez-vous ne soit raccourci ou reporté.
- [ ] Un retard réduit-il la prestation, ou la décale-t-il si l'agenda le permet ?
- [ ] Ce qui s'applique en cas d'absence sans prévenir (acompte conservé ?).

---

## 4. Déplacement à domicile

*État : à rédiger.*

**À décider :**

- [ ] Zones desservies et frais de déplacement par zone (valeurs de démonstration : 3 000, 5 000 et 7 000 FCFA, src/config/home-visit.ts).
- [ ] Temps de trajet par zone (démonstration : 30, 45 et 60 min), bloqué dans l'agenda avant et après le rendez-vous.
- [ ] Conditions sur place (espace, lumière, point d'eau) et ce qui s'applique si elles ne sont pas réunies.

---

## 5. Produits, allergies et résultat

*État : à rédiger.*

**À décider :**

- [ ] Produits utilisés, et comment signaler une allergie ou une sensibilité du cuir chevelu.
- [ ] Ce qui est garanti après une pose (reprise d'une lock qui se défait, et dans quel délai).
- [ ] Prestations sur mineures : âge minimum et présence d'un parent.
- [ ] Limites de responsabilité — à faire valider par un juriste.

---

## 6. Moyens de paiement

*État : rédigée, décisions ouvertes.*

**Texte en ligne aujourd'hui :**

> Le règlement se fait au salon, le jour du rendez-vous. Aucun paiement n'est demandé sur ce site.
>
> Le montant indiqué à la réservation comprend, pour un rendez-vous à domicile, les frais de déplacement de votre zone.
>
> Les montants sont exprimés en francs CFA (XOF), en unités entières.

**À décider :**

- [ ] Paiement en ligne (Wave, Orange Money) : en pause tant que Locksee n'a pas de compte marchand. Les points ci-dessous seront à trancher à son ouverture.
- [ ] Remboursement d'un paiement en ligne déjà encaissé : dans quels cas, sous quel délai, et selon quelles modalités (les frais d'encaissement ne sont pas restitués par le prestataire).
- [ ] Taux et plancher de l'acompte : le site applique aujourd'hui 30 % du tarif, arrondi aux 500 FCFA supérieurs, au moins 3 000 FCFA (src/features/booking/deposit.ts).

---

## 7. Données personnelles

*État : rédigée, décisions ouvertes.*

**Texte en ligne aujourd'hui :**

> Un rendez-vous demande vos nom et prénom, votre adresse e-mail, votre numéro de téléphone, votre pays, et le cas échéant une note libre. Ces informations servent à gérer votre rendez-vous et à vous envoyer les messages décrits ci-dessous.
>
> La veille d'un rendez-vous confirmé, un rappel vous est envoyé par e-mail.
>
> Si vous l'avez accepté en réservant, un e-mail vous prévient quand votre prochain resserrage approche. Il n'est envoyé qu'une fois par prestation, et jamais si un rendez-vous est déjà prévu.
>
> Trois heures après la fin de votre rendez-vous, une invitation à donner votre avis vous est envoyée, suivie d'une seule relance trois jours plus tard. Un avis déposé interrompt ces envois.
>
> Un avis n'est publié sur ce site qu'après vérification, et uniquement si vous avez autorisé sa publication.
>
> Vos informations sont consultables depuis notre outil de gestion et peuvent être exportées au format tableur ; chaque export est enregistré dans notre journal interne.
>
> Ce site ne vend ni ne loue vos informations à personne.

**À décider :**

- [ ] Durée de conservation des rendez-vous et des coordonnées des clientes.
- [ ] Responsable du traitement : dénomination exacte et adresse à citer.
- [ ] Déclaration auprès de la Commission de protection des données personnelles (CDP) : à vérifier, et numéro à citer si elle existe.
- [ ] Adresse à laquelle une demande d'accès, de correction ou de suppression doit être envoyée.
- [ ] Lien de désinscription des relances de resserrage (à ajouter au message).

---

## 8. Mentions légales

*État : à rédiger.*

**À décider :**

- [ ] Dénomination exacte de l'exploitante.
- [ ] NINEA et RCCM.
- [ ] Adresse.
- [ ] Nom de la responsable de la publication.
- [ ] Hébergeur du site : nom et adresse, une fois l'hébergement choisi.

---

## Après validation

Pour chaque section arrêtée, dans `src/config/terms.ts` :

1. écrire les paragraphes dans `body`, en français **et** en anglais ;
2. vider le tableau `decisions` ;
3. passer `status` à `"REAL"`.

Quand la dernière section est complète, renseigner `termsRevision` avec la
date de validation. Alors, **sans autre intervention** :

- la page `/conditions` cesse d'être `noindex` ;
- elle apparaît dans le plan du site ;
- l'avertissement et les mentions « section non rédigée » disparaissent.

Relancer `npm run terms:doc` pour que ce document reflète le nouvel état.

## Deux points à traiter avec le reste du site

La FAQ publie déjà deux engagements que ces conditions doivent confirmer ou
corriger — ils sont en ligne, eux :

- report ou annulation **sans frais** si la sortie ne peut se faire en
  sécurité (section Météo) ;
- modification ou annulation « selon les conditions en vigueur » — qui
  n'existent pas encore (section Modification et annulation).

Par ailleurs, le tunnel de réservation **ne fait accepter aucune condition**
au client : il n'y a ni case à cocher, ni lien vers `/conditions` à l'étape
de confirmation. Des conditions que personne n'accepte sont difficilement
opposables. À brancher une fois le texte arrêté — c'est un changement de
code, pas une décision commerciale.
