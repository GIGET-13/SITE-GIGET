/**
 * Politique d'authentification de l'API du back-office (`/api/*`).
 *
 * Deux modes, sélectionnés par `AUTH_API_MODE` :
 *
 * - `compat` (défaut) : le jeton présenté est vérifié et devient l'identité
 *   autoritaire (`req.user`) ; une requête **sans** jeton reste acceptée et
 *   l'identité déclarée par le client est utilisée (période de compatibilité,
 *   voir `resolveRequestIdentity`). Aucun parcours existant ne régresse tant
 *   que le frontend n'attache pas le jeton à tous ses appels.
 * - `enforce` : toute requête sans jeton valide est refusée (`401`), hors des
 *   exceptions listées ci-dessous. État cible de l'API.
 *
 * Le détail d'exploitation (bascule, vérifications) est décrit dans
 * `documentation/src/content/docs/giget/securite/mecanismes/controle-acces-api.mdx`.
 */
export const API_AUTH_MODES = Object.freeze({
  COMPAT: "compat",
  ENFORCE: "enforce",
});

export const DEFAULT_API_AUTH_MODE = API_AUTH_MODES.COMPAT;

/**
 * Lit `AUTH_API_MODE`.
 *
 * @param {unknown} value
 * @returns {"compat"|"enforce"|null} `null` si la valeur est absente ou inconnue
 *   (une valeur inconnue est refusée au démarrage par `validateEnv`).
 */
export function parseApiAuthMode(value) {
  const normalized = String(value ?? "")
    .trim()
    .toLowerCase();

  if (!normalized) {
    return null;
  }

  return Object.values(API_AUTH_MODES).includes(normalized) ? normalized : null;
}

/**
 * Les seules adresses `/api/*` réellement publiques.
 *
 * `/health` et `/api/health` n'y figurent pas à dessein : les deux adresses
 * sont enregistrées avant cette garde (`app/routes/registerHealthRoute.js`)
 * et ne sont donc jamais soumises à elle. `/api/auth/sso/*` n'y figure pas non
 * plus : ces routes exigent déjà l'en-tête `Authorization: Bearer` (cf.
 * `features/users/auth/services/sso/sso.service.js`).
 *
 * Chaque exception doit rester justifiée par un appelant réellement anonyme.
 */
export const API_AUTH_EXCEPTIONS = Object.freeze([
  {
    method: "POST",
    path: "/api/auth/login",
    reason: "Délivre la paire de jetons : aucun jeton n'existe avant cet appel.",
  },
  {
    method: "POST",
    path: "/api/auth/refresh",
    reason: "Le refresh token du corps est l'identité de la requête (rotation de session).",
  },
  {
    method: "POST",
    path: "/api/contact/send",
    reason:
      "Formulaire de contact du site public — visiteurs non connectés (frontend/src/public-site/pages/Contact.jsx).",
  },
]);

/**
 * Normalise une URL pour la comparaison : chemin seul, sans query ni fragment,
 * sans barre oblique finale (sauf racine).
 *
 * @param {string} url
 * @returns {string}
 */
export function normalizeApiPath(url) {
  const raw = String(url || "")
    .split("?")[0]
    .split("#")[0];
  const withLeadingSlash = raw.startsWith("/") ? raw : `/${raw}`;

  return withLeadingSlash.length > 1 ? withLeadingSlash.replace(/\/+$/, "") : withLeadingSlash;
}

/**
 * Indique si la requête vise une exception publique.
 *
 * La comparaison est exacte (méthode + chemin normalisé) : aucune route
 * supplémentaire n'est exemptée par préfixe, une barre finale ou une casse
 * différente.
 *
 * @param {string} method
 * @param {string} url
 * @returns {boolean}
 */
export function isApiAuthException(method, url) {
  const normalizedMethod = String(method || "")
    .trim()
    .toUpperCase();
  const path = normalizeApiPath(url);

  return API_AUTH_EXCEPTIONS.some(
    (exception) => exception.method === normalizedMethod && exception.path === path,
  );
}
