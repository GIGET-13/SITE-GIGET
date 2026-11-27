/**
 * Registre des espaces (portails) de l'écosystème GIGET.
 *
 * ⚠️ Miroir de `giget/backend/src/features/users/config/portal-access.config.js`,
 * de `api/backend/src/features/users/auth/services/sso/ssoExchange.service.js`
 * et de `viaedomo/backend/src/features/auth/services/session/helpers/finalizeSsoSession.helper.js`
 * (PORTAL_KEYS). Toute évolution des clés doit être répercutée aux quatre
 * copies ; l'alignement est vérifié par `documentation/scripts/check-docs.mjs`.
 *
 * @module config/portals
 */

/** Clés canoniques des espaces. */
export const PORTAL_KEYS = Object.freeze({
  GIGET: "giget",
  VIAEDOMO: "viaedomo",
  API_GIGET: "apiGiget",
});

/** Ordre d'affichage (et de priorité) des espaces dans les sélecteurs. */
export const PORTAL_ORDER = Object.freeze([
  PORTAL_KEYS.GIGET,
  PORTAL_KEYS.VIAEDOMO,
  PORTAL_KEYS.API_GIGET,
]);

/**
 * Ordre d'affichage dans le sélecteur d'espace (tiroir SSO).
 *
 * VIAE DOMO doit **toujours** apparaître en dernier dans la liste.
 */
export const PORTAL_SWITCH_ORDER = Object.freeze([
  PORTAL_KEYS.GIGET,
  PORTAL_KEYS.API_GIGET,
  PORTAL_KEYS.VIAEDOMO,
]);

/** Identifiant de l'espace servi par cette application (giget.fr = hub). */
export const CURRENT_PORTAL = PORTAL_KEYS.GIGET;

/** URL racine du hub GIGET (portail d'identité, seul émetteur de tickets SSO). */
export const GIGET_HUB_URL = String(
  import.meta.env.VITE_GIGET_PORTAL_URL || "https://giget.fr",
).replace(/\/+$/, "");

/**
 * Route du relais SSO du hub (bascule vers un autre espace).
 * Accepte aussi `?to=giget` : le retour au back-office du hub, sans ticket
 * (branche locale du relais, voir pages/portails/sso-relay-page.jsx).
 */
export const SSO_RELAY_PATH = "/sso/relay";

/** Route "Mon espace" : reprise du dernier espace autorisé. */
export const PORTAL_RESUME_PATH = "/portail";

/** Route de déconnexion du hub (purge la session giget.fr). */
export const PORTAL_LOGOUT_PATH = "/deconnexion";

/** Route de connexion du hub (destination commune après déconnexion). */
export const PORTAL_LOGIN_PATH = "/connexion";

/** Descripteurs des espaces. `url` = racine publique, `home` = route d'accueil interne. */
export const PORTALS = Object.freeze({
  [PORTAL_KEYS.GIGET]: Object.freeze({
    key: PORTAL_KEYS.GIGET,
    label: "GIGET",
    url: GIGET_HUB_URL,
    sameApp: true,
    image: "/portails/giget.png",
  }),
  [PORTAL_KEYS.VIAEDOMO]: Object.freeze({
    key: PORTAL_KEYS.VIAEDOMO,
    label: "VIAE DOMO GIGET",
    url: "https://viaedomo.giget.fr",
    sameApp: false,
    image: "/portails/viaedomo.png",
  }),
  [PORTAL_KEYS.API_GIGET]: Object.freeze({
    key: PORTAL_KEYS.API_GIGET,
    label: "API GIGET",
    url: "https://api.giget.fr",
    sameApp: false,
    image: "/portails/api-giget.png",
  }),
});

/**
 * Construit l'URL de bascule vers un espace.
 *
 * - Espace courant → URL racine (aucun ticket nécessaire).
 * - Autre espace → relais SSO du hub, qui signe un ticket et redirige.
 *
 * @param {string} targetKey - Clé de l'espace visé (PORTAL_KEYS.*).
 * @param {string} [fromKey=CURRENT_PORTAL] - Clé de l'espace d'où l'on part.
 * @returns {string} URL absolue de bascule.
 */
export function buildPortalSwitchUrl(targetKey, fromKey = CURRENT_PORTAL) {
  const target = PORTALS[targetKey];
  if (!target) return GIGET_HUB_URL + "/";

  if (targetKey === fromKey) {
    return `${target.url}/`;
  }

  return `${GIGET_HUB_URL}${SSO_RELAY_PATH}?to=${encodeURIComponent(targetKey)}`;
}

/**
 * Liste les espaces autorisés **autres que l'espace courant**.
 *
 * C'est cette liste qui décide de l'affichage du sélecteur : vide ⇒ aucun
 * chevron (l'utilisateur n'a qu'un seul espace, il n'y a rien à basculer).
 *
 * @param {{[key: string]: boolean}|null|undefined} portalAccess
 * @param {string} [currentKey=CURRENT_PORTAL]
 * @returns {Array<{key: string, label: string, url: string, image: string, switchUrl: string}>}
 */
export function resolveSwitchablePortals(portalAccess, currentKey = CURRENT_PORTAL) {
  if (!portalAccess) return [];

  return PORTAL_SWITCH_ORDER.filter(
    (key) => key !== currentKey && portalAccess[key] === true,
  ).map((key) => ({
    key,
    label: PORTALS[key].label,
    url: PORTALS[key].url,
    image: PORTALS[key].image,
    switchUrl: buildPortalSwitchUrl(key, currentKey),
  }));
}
