# Paiement en ligne — en pause

> Décidé le 2 décembre 2026 : Locksee n'est pas prête à encaisser en ligne.
> Aujourd'hui, toutes les clientes règlent **au salon**.

Le code est intact et testé ; il est simplement inactif tant que les clés
Unitech Pay ne sont pas configurées.

## Ce qui est en place (inactif)

- Wave et Orange Money via Unitech Pay : `src/features/payments/`.
- Acompte de 30 % (arrondi aux 500 FCFA supérieurs, au moins 3 000 FCFA),
  le reste au salon : `src/features/booking/deposit.ts` (testé).
- Page de paiement, webhook signé, expiration qui libère le créneau,
  e-mail « Réglez votre acompte ».
- Le formulaire de réservation ne montre que les moyens configurés
  (`src/app/(site)/[locale]/reservation/page.tsx`) : sans clés, seul
  « Payer au salon » apparaît.

## Pour le réactiver

1. Ouvrir le compte marchand Unitech Pay au nom de Locksee, puis renseigner
   ses variables (voir `.env.example` et `docs/DEPLOIEMENT.md`).
2. Faire valider par Locksee le taux de l'acompte et la politique de
   remboursement (`docs/CONDITIONS-A-VALIDER.md`, section « Moyens de paiement »).
3. Remettre les textes ci-dessous :
   - FAQ « Faut-il payer à l'avance ? » (`src/i18n/dictionaries/fr.ts`) ;
   - section « Moyens de paiement » des conditions (`src/config/terms.ts`),
     puis `npm run terms:doc`.
4. Tester un vrai paiement de bout en bout (jamais fait à ce jour).

## Textes à remettre

**FAQ — Faut-il payer à l'avance ?**

> Vous pouvez régler au salon. En ligne, par Wave ou Orange Money, vous ne
> versez qu'un acompte de 30 % du tarif, qui bloque votre créneau ; le reste
> se règle le jour du rendez-vous.

**Conditions — Moyens de paiement (fr)**

- Le règlement au salon, le jour du rendez-vous, est toujours proposé.
- En ligne, par Wave ou par Orange Money, seul un acompte est encaissé ; son
  montant vous est indiqué avant tout paiement. Le reste du tarif se règle au
  salon. Les moyens de règlement ouverts sont ceux que le formulaire de
  réservation vous laisse sélectionner.
- Les paiements Wave et Orange Money sont traités par notre prestataire
  Unitech Pay. Aucune donnée bancaire ne transite par ce site ni n'y est
  conservée : vous réglez dans l'application de votre opérateur, ou en scannant
  un code présenté à l'écran.
- Le paiement par Wave nécessite un numéro de téléphone mobile sénégalais.
- Tant que l'acompte n'est pas constaté par notre prestataire, le créneau n'est
  que provisoirement retenu. À défaut de paiement dans le délai affiché, la
  demande est annulée et le créneau libéré. Une fois l'acompte reçu, la demande
  attend la validation de Locksee.
- Les montants sont exprimés en francs CFA (XOF), en unités entières.

**Conditions — Payment methods (en)**

- Payment at the salon, on the day of the appointment, is always available.
- Online, by Wave or Orange Money, only a deposit is charged; its amount is
  shown before any payment, and the balance is paid at the salon.
- Wave and Orange Money payments are handled by our provider Unitech Pay. No
  banking data passes through this website or is stored on it.
- Paying by Wave requires a Senegalese mobile phone number.
- Until our provider has received the deposit, the slot is held provisionally.
  If no payment is received within the time shown, the request is cancelled and
  the slot released. Once the deposit is received, the request awaits Locksee's
  approval.
- Amounts are shown in CFA francs (XOF), in whole units.
