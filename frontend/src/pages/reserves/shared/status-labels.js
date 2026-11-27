/**
 * Libellés et messages partagés de l'espace « Réserves ».
 *
 * ⚠️ Aucun calcul de retard, de délai ou de pénalité n'est affiché : la règle
 * contractuelle n'est pas validée (décision produit). Les statuts se limitent à
 * « levée / en attente » côté contrat et « devis émis / en attente » côté
 * propriétaire.
 */
export const RESERVE_STATUS_LABELS = Object.freeze({
  levee: "Levée",
  en_attente: "En attente",
  devis_emis: "Devis émis",
  devis_en_attente: "Devis en attente",
});

/** Options du filtre « statut des réserves ». */
export const RESERVE_STATUS_OPTIONS = Object.freeze([
  { value: "levee", label: "Réserve contrat levée" },
  { value: "en_attente", label: "Réserve contrat en attente" },
  { value: "devis_emis", label: "Devis propriétaire émis" },
  { value: "devis_en_attente", label: "Devis propriétaire en attente" },
]);

export const VERIFIED_STATUS_HINT =
  "Données extraites du rapport d'intervention. Aucun délai ni pénalité n'est calculé dans cette version.";
