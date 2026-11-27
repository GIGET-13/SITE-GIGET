/**
 * Délai de relance des rapports (règle métier « J+7 », documentée dans
 * `giget/logique-metier/rapports/cycle-de-vie-et-fichiers.mdx`).
 *
 * Deux chemins posent la même date `date_relance_email` :
 * - la relance consultant (`features/rapports/controllers/rapports-relance.controller.js`) ;
 * - l'envoi d'un rapport adhérent ou consultant
 *   (`features/emails/services/sendEmail.service.js`).
 *
 * Les deux lisent cette valeur unique : une modification du délai s'applique
 * par construction aux deux chemins.
 */
export const RELANCE_DELAY_DAYS = 7;
