/**
 * Échappe les caractères spéciaux d'une expression régulière : construit un
 * motif « contient » littéral à partir d'une saisie utilisateur.
 *
 * Source unique des filtres texte des listes — les services de requête des
 * rapports et des réserves en portaient chacun une copie identique.
 */
export function escapeRegex(value = "") {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
