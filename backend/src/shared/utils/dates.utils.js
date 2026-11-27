// parseDate — implémentation backend, sans module partagé possible avec le
// frontend (runtimes séparés : navigateur contre node). Elle sert au parsing
// des exports Excel de `parseReserveExcel.service.js` : format DD/MM/YYYY en
// priorité, sinon repli sur le `Date` natif.
// La contrepartie frontend s'appelle aussi `parseDate`
// (`frontend/src/utils/dates.js`, ex-`use-datatable.jsx`) mais son
// implémentation a divergé : elle détecte en plus MM/DD/YYYY, ISO et
// DD-MM-YYYY pour le tri de l'interface. Les deux fonctions ne sont donc PAS
// identiques : toute évolution doit être décidée côté par côté, selon le
// besoin réel (constat T-106 corrigé — l'ancien commentaire « miroir, source
// logique use-datatable/parseReserveExcel, toute évolution répercutée des
// deux côtés » ne décrivait plus le code).

export function parseDate(dateString) {
  if (!dateString) {
    return null;
  }

  if (typeof dateString === "string") {
    const parts = dateString.split("/");
    if (parts.length === 3) {
      return new Date(parts[2], parts[1] - 1, parts[0]);
    }
  }

  try {
    return new Date(dateString);
  } catch {
    return null;
  }
}
