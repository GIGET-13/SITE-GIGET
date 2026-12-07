export const VIAEDOMO_ONLY_ROLE = "VIAEDOMO_ONLY";
export const VIAEDOMO_ONLY_USERNAME_PREFIX = "TEMP-";

export const GIGET_USER_ROLES = Object.freeze([
  "Administrateur",
  "Consultant",
  "Adhérent",
  "Prestataire",
  "Sous-Prestataire",
  "Plomberie",
  "Plomberie-Magasinier",
  "Plomberie-Invité",
  VIAEDOMO_ONLY_ROLE,
]);

const API_GIGET_ALLOWED_ROLES = new Set(["Administrateur", "Consultant"]);

// ⚠️ Doit rester strictement identique au miroir frontend
// `giget/frontend/src/config/portal-access.js` : une liste divergente ferait
// apparaître ou disparaître l'accès API GIGET selon le service qui répond.
// L'alignement des copies est vérifié par `documentation/scripts/check-docs.mjs`.
const API_GIGET_EXCEPTION_USERNAMES = new Set([
  "paca_ascenseurs",
  "l'ascensoriste",
  "kone",
  "unicil",
]);

function normalizePortalUsername(username) {
  return String(username || "")
    .trim()
    .toLowerCase();
}

export function normalizeUsernameForRole(role, username) {
  const rawUsername = String(username || "").trim();

  if (String(role || "").trim() !== VIAEDOMO_ONLY_ROLE) {
    return rawUsername;
  }

  const withoutPrefix = rawUsername.replace(/^TEMP-/i, "");
  return `${VIAEDOMO_ONLY_USERNAME_PREFIX}${withoutPrefix}`;
}

export function isValidUsernameForRole(role, username) {
  if (String(role || "").trim() !== VIAEDOMO_ONLY_ROLE) {
    return true;
  }

  return String(username || "")
    .trim()
    .toUpperCase()
    .startsWith(VIAEDOMO_ONLY_USERNAME_PREFIX);
}

function isApiGigetExceptionalUsername(username) {
  return API_GIGET_EXCEPTION_USERNAMES.has(normalizePortalUsername(username));
}

/** Clés canoniques des espaces, partagées avec les fronts (giget / viaedomo / api-giget). */
const PORTAL_KEYS = Object.freeze({
  GIGET: "giget",
  VIAEDOMO: "viaedomo",
  API_GIGET: "apiGiget",
});

/** Rôles autorisés sur le back-office GIGET (miroir du frontend giget.fr). */
const GIGET_ALLOWED_ROLES = new Set([
  "Administrateur",
  "Consultant",
  "Adhérent",
  "Prestataire",
  // Miroir du frontend : les sous-prestataires accèdent au back-office pour
  // consulter leurs réserves (seule entrée de menu autorisée pour ce rôle).
  "Sous-Prestataire",
  "Plomberie",
  "Plomberie-Magasinier",
  "Plomberie-Invité",
]);

/** Rôles autorisés sur VIAE DOMO (miroir de usernameMapping.config.js). */
const VIAEDOMO_ALLOWED_ROLES = new Set([
  "Administrateur",
  "Plomberie",
  "Plomberie-Magasinier",
  VIAEDOMO_ONLY_ROLE,
]);

/**
 * Compte "VIAE DOMO uniquement" : rôle dédié ou pseudo préfixé TEMP-.
 * @param {object|string} userOrRole
 * @param {string} [maybeUsername]
 * @returns {boolean}
 */
function isViaedomoOnlyAccount(userOrRole, maybeUsername) {
  const role = typeof userOrRole === "object" && userOrRole !== null ? userOrRole.role : userOrRole;
  const username =
    typeof userOrRole === "object" && userOrRole !== null ? userOrRole.username : maybeUsername;

  return (
    String(role || "")
      .trim()
      .toUpperCase() === VIAEDOMO_ONLY_ROLE ||
    String(username || "")
      .trim()
      .toUpperCase()
      .startsWith(VIAEDOMO_ONLY_USERNAME_PREFIX)
  );
}

export function canAccessApiGigetPortal(userOrRole, maybeUsername) {
  const role = typeof userOrRole === "object" && userOrRole !== null ? userOrRole.role : userOrRole;
  const username =
    typeof userOrRole === "object" && userOrRole !== null ? userOrRole.username : maybeUsername;

  const normalizedRole = String(role || "").trim();

  if (API_GIGET_ALLOWED_ROLES.has(normalizedRole)) {
    return true;
  }

  return isApiGigetExceptionalUsername(username);
}

/**
 * Calcule les espaces accessibles à un utilisateur GIGET.
 *
 * ⚠️ Doit rester strictement alignée avec les gardes d'entrée des routes SSO,
 * sinon un utilisateur verrait un espace qu'il ne peut pas ouvrir.
 *
 * @param {{role?: string, username?: string}|null} user
 * @returns {{giget: boolean, viaedomo: boolean, apiGiget: boolean}}
 */
export function resolvePortalAccess(user) {
  if (isViaedomoOnlyAccount(user)) {
    return {
      [PORTAL_KEYS.GIGET]: false,
      [PORTAL_KEYS.VIAEDOMO]: true,
      [PORTAL_KEYS.API_GIGET]: false,
    };
  }

  const role = String(user?.role || "").trim();

  return {
    [PORTAL_KEYS.GIGET]: GIGET_ALLOWED_ROLES.has(role),
    [PORTAL_KEYS.VIAEDOMO]: VIAEDOMO_ALLOWED_ROLES.has(role),
    [PORTAL_KEYS.API_GIGET]: canAccessApiGigetPortal(user),
  };
}
