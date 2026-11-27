/**
 * Résolution des autorisations d'espaces (portails) côté client.
 *
 * ⚠️ Miroir de `giget/backend/src/features/users/config/portal-access.config.js`
 * — le backend reste l'autorité de validation finale (les routes SSO refusent
 * ce que le client aurait laissé passer). Toute évolution des règles doit être
 * répercutée aux deux copies ; l'alignement est vérifié par
 * `documentation/scripts/check-docs.mjs`.
 *
 * @module config/portal-access
 */

import { PORTAL_KEYS } from "./portals";

const VIAEDOMO_ONLY_ROLE = "VIAEDOMO_ONLY";

/**
 * Comptes autorisés nominativement à ouvrir API GIGET en plus des rôles
 * autorisés (miroir exact du backend).
 */
const API_GIGET_EXCEPTION_USERNAMES = new Set([
  "paca_ascenseurs",
  "l'ascensoriste",
  "kone",
  "unicil"
]);

const VIAEDOMO_ALLOWED_ROLES = new Set([
  "Administrateur",
  "Plomberie",
  "Plomberie-Magasinier",
  VIAEDOMO_ONLY_ROLE,
]);

const GIGET_ALLOWED_ROLES = new Set([
  "Administrateur",
  "Consultant",
  "Adhérent",
  "Prestataire",
  // Les sous-prestataires n'avaient aucun accès au back-office : ils ne
  // voyaient donc jamais leurs réserves. Leur espace se limite à la page
  // « Réserves » (aucune autre entrée de menu ne les autorise).
  "Sous-Prestataire",
  "Plomberie",
  "Plomberie-Magasinier",
  "Plomberie-Invité",
]);

const API_GIGET_ALLOWED_ROLES = new Set(["Administrateur", "Consultant"]);

function normalizeUsername(username) {
  return String(username || "").trim().toLowerCase();
}

/**
 * Compte "VIAE DOMO uniquement" : rôle dédié ou pseudo préfixé TEMP-.
 *
 * @param {string} role
 * @param {string} username
 * @returns {boolean}
 */
export function isViaedomoOnlyAccount(role, username) {
  return (
    String(role || "").trim().toUpperCase() === VIAEDOMO_ONLY_ROLE ||
    String(username || "").trim().toUpperCase().startsWith("TEMP-")
  );
}

/**
 * Calcule les espaces accessibles à un compte GIGET.
 *
 * @param {string} role - Rôle GIGET (ex. "Administrateur", "VIAEDOMO_ONLY").
 * @param {string} username - Nom d'utilisateur GIGET.
 * @returns {{giget: boolean, viaedomo: boolean, apiGiget: boolean}}
 */
export function resolvePortalPermissions(role, username) {
  const normalizedRole = String(role || "").trim();

  if (isViaedomoOnlyAccount(normalizedRole, username)) {
    return {
      [PORTAL_KEYS.GIGET]: false,
      [PORTAL_KEYS.VIAEDOMO]: true,
      [PORTAL_KEYS.API_GIGET]: false,
    };
  }

  const hasApiException = API_GIGET_EXCEPTION_USERNAMES.has(normalizeUsername(username));

  return {
    [PORTAL_KEYS.GIGET]: GIGET_ALLOWED_ROLES.has(normalizedRole),
    [PORTAL_KEYS.VIAEDOMO]: VIAEDOMO_ALLOWED_ROLES.has(normalizedRole),
    [PORTAL_KEYS.API_GIGET]:
      API_GIGET_ALLOWED_ROLES.has(normalizedRole) || hasApiException,
  };
}

/**
 * Normalise un bloc `portalAccess` reçu du backend (SSO) ou reconstruit
 * localement, en garantissant un objet complet et booléen.
 *
 * @param {{[key: string]: unknown}|null|undefined} raw
 * @returns {{giget: boolean, viaedomo: boolean, apiGiget: boolean}|null}
 */
export function normalizePortalAccess(raw) {
  if (!raw || typeof raw !== "object") return null;

  return {
    [PORTAL_KEYS.GIGET]: raw[PORTAL_KEYS.GIGET] === true,
    [PORTAL_KEYS.VIAEDOMO]: raw[PORTAL_KEYS.VIAEDOMO] === true,
    [PORTAL_KEYS.API_GIGET]: raw[PORTAL_KEYS.API_GIGET] === true,
  };
}

/**
 * Reconstruit `portalAccess` pour l'utilisateur d'une session giget.fr
 * existante (l'information n'est pas stockée dans react-auth-kit).
 *
 * @param {{role?: string, username?: string}|null|undefined} user
 * @returns {{giget: boolean, viaedomo: boolean, apiGiget: boolean}|null}
 */
export function resolvePortalAccessForUser(user) {
  if (!user) return null;

  return resolvePortalPermissions(user.role, user.username);
}
