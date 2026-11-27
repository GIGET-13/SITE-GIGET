/**
 * Lecture du message d'erreur de l'API GIGET — lecteur unique côté frontend.
 *
 * Contrat d'erreur unique (documentation « Référence API » § Format d'erreur) :
 * les erreurs produites par les gestionnaires centraux du backend (404, 500,
 * 501) portent l'enveloppe `{ success: false, error: { message, code?,
 * details? } }` ; les contrôleurs de routes métier gardent leur forme courte
 * `{ success: false, message }`. Ce module est le seul endroit qui lit ces deux
 * formes, avec priorité à l'enveloppe.
 *
 * Renvoie `null` plutôt qu'un texte par défaut : chaque appelant conserve son
 * propre message de repli, donc aucun texte affiché par l'interface ne change.
 *
 * Les charges utiles déjà extraites se lisent via `readApiErrorMessage(payload)` :
 * réponse `success: false` en HTTP 200, ou corps d'erreur relu en JSON. Un corps
 * binaire (`responseType: "blob"`) doit d'abord être relu par l'appelant
 * (`await data.text()` puis `JSON.parse`) avant de passer ici.
 */

/** Une chaîne non vide (un message vide ne doit pas masquer le repli). */
function asMessage(value) {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

/** Message d'erreur d'une charge utile déjà extraite, ou `null`. */
export function readApiErrorMessage(payload) {
  return asMessage(payload?.error?.message) ?? asMessage(payload?.message);
}

/** Message d'erreur d'une erreur axios (ou équivalent), ou `null`. */
export function getApiErrorMessage(error) {
  return readApiErrorMessage(error?.response?.data);
}
