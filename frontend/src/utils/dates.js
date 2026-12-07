// Utilitaire dates centralisé (frontend).
// Source logique : parseDate/compareDates extraits de `@/hooks/use-datatable.jsx`,
// formatRelativeDate extrait de `@/pages/rapports/comp-attente/utils/dateUtils.jsx`.
// Les modules d'origine ré-exportent depuis ici — pas de double logique.

// Fonction pour détecter et convertir différents formats de date
export const parseDate = (dateString) => {
  if (!dateString) return null;

  const str = String(dateString).trim();

  // Format DD/MM/YYYY (ex: "10/06/2025")
  const ddmmyyyyRegex = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
  const ddmmyyyyMatch = str.match(ddmmyyyyRegex);
  if (ddmmyyyyMatch) {
    const [, day, month, year] = ddmmyyyyMatch;
    return new Date(Number.parseInt(year), Number.parseInt(month) - 1, Number.parseInt(day));
  }

  // Format MM/DD/YYYY (ex: "06/10/2025")
  const mmddyyyyRegex = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
  const mmddyyyyMatch = str.match(mmddyyyyRegex);
  if (mmddyyyyMatch) {
    const [, month, day, year] = mmddyyyyMatch;
    // On privilégie DD/MM/YYYY mais on garde cette possibilité
    const date1 = new Date(Number.parseInt(year), Number.parseInt(month) - 1, Number.parseInt(day)); // MM/DD
    const date2 = new Date(Number.parseInt(year), Number.parseInt(day) - 1, Number.parseInt(month)); // DD/MM

    // Si le jour > 12, alors c'est forcément DD/MM/YYYY
    if (Number.parseInt(day) > 12) {
      return date2;
    }
    // Si le mois > 12, alors c'est forcément MM/DD/YYYY
    if (Number.parseInt(month) > 12) {
      return date1;
    }
    // Par défaut, on assume DD/MM/YYYY (format européen)
    return date2;
  }

  // Format ISO (YYYY-MM-DD) ou autres formats standards
  const isoDate = new Date(str);
  if (!Number.isNaN(isoDate.getTime())) {
    return isoDate;
  }

  // Format DD-MM-YYYY
  const ddmmyyyyDashRegex = /^(\d{1,2})-(\d{1,2})-(\d{4})$/;
  const ddmmyyyyDashMatch = str.match(ddmmyyyyDashRegex);
  if (ddmmyyyyDashMatch) {
    const [, day, month, year] = ddmmyyyyDashMatch;
    return new Date(Number.parseInt(year), Number.parseInt(month) - 1, Number.parseInt(day));
  }

  return null;
};

// Fonction pour comparer les dates
export const compareDates = (a, b, direction) => {
  const dateA = parseDate(a);
  const dateB = parseDate(b);

  // Si les deux ne sont pas des dates valides, tri alphabétique
  if (!dateA && !dateB) {
    return direction === "asc"
      ? String(a).localeCompare(String(b))
      : String(b).localeCompare(String(a));
  }

  // Si une seule est une date valide, elle va en premier (ou dernier selon direction)
  if (!dateA) return direction === "asc" ? 1 : -1;
  if (!dateB) return direction === "asc" ? -1 : 1;

  // Comparaison de dates
  return direction === "asc"
    ? dateA.getTime() - dateB.getTime()
    : dateB.getTime() - dateA.getTime();
};

export const formatRelativeDate = (dateString) => {
  if (!dateString) return "date inconnue";

  let date;

  // Vérifier si la date est au format français JJ/MM/AAAA
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(dateString)) {
    // Parser manuellement la date au format français
    const [day, month, year] = dateString.split("/").map(Number);
    date = new Date(year, month - 1, day); // Mois commence à 0 en JS
  } else {
    // Essayer avec le format standard
    date = new Date(dateString);
  }

  // Vérifier si la date est valide
  if (Number.isNaN(date.getTime())) {
    console.error("Date invalide:", dateString);
    return "date invalide";
  }

  const now = new Date();

  // Calculer la différence en millisecondes
  const diff = now - date;

  // Convertir en jours
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (days < 1) {
    return "aujourd'hui";
  }
  if (days === 1) {
    return "hier";
  }
  if (days < 7) {
    return `il y a ${days} jours`;
  }
  if (days < 30) {
    const weeks = Math.floor(days / 7);
    return `il y a ${weeks} semaine${weeks > 1 ? "s" : ""}`;
  }
  if (days < 365) {
    const months = Math.floor(days / 30);
    return `il y a ${months} mois`;
  }
  const years = Math.floor(days / 365);
  return `il y a ${years} an${years > 1 ? "s" : ""}`;
};
