/**
 * Mémoire locale du hub GIGET : espace actif et dernière page visitée.
 *
 * Ces clés vivent dans le localStorage de giget.fr uniquement. Chaque espace
 * (VIAE DOMO, API GIGET) mémorise de son côté sa propre dernière page : le hub
 * n'a donc jamais besoin de lire le stockage d'un autre domaine.
 *
 * @module utils/portal-session
 */

import { CURRENT_PORTAL, PORTAL_ORDER } from "@/config/portals";

/** Espace choisi en dernier par l'utilisateur (bascule ou choix à la connexion). */
const ACTIVE_PORTAL_KEY = "giget_active_portal";

/**
 * Dernière page visitée dans le back-office, **par utilisateur**.
 *
 * Le stockage est indexé par nom d'utilisateur : sans cela, la page mémorisée
 * par un compte pourrait être restaurée pour un autre (rôles différents), et
 * ouvrir une page que ce rôle n'a pas à voir.
 */
const LAST_PATHS_KEY = "giget_last_paths";

function safeGet(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Stockage indisponible (navigation privée) : la bascule reste fonctionnelle.
  }
}

function safeParse(value) {
  if (!value) return null;

  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function normalizeUsername(username) {
  return String(username || "")
    .trim()
    .toLowerCase();
}

/**
 * Lit l'espace actif mémorisé.
 *
 * @returns {string} Clé d'espace (repli sur GIGET si absent ou invalide).
 */
export function readActivePortal() {
  const stored = safeGet(ACTIVE_PORTAL_KEY);

  return PORTAL_ORDER.includes(stored) ? stored : CURRENT_PORTAL;
}

/**
 * Mémorise l'espace actif.
 *
 * @param {string} portalKey - Clé d'espace (PORTAL_KEYS.*).
 * @returns {void}
 */
export function writeActivePortal(portalKey) {
  if (!PORTAL_ORDER.includes(portalKey)) return;

  safeSet(ACTIVE_PORTAL_KEY, portalKey);
}

/**
 * Lit la dernière page visitée par un utilisateur dans le back-office GIGET.
 *
 * @param {string} username - Nom d'utilisateur GIGET.
 * @returns {string} Chemin interne, ou chaîne vide.
 */
export function readGigetLandingPath(username) {
  const key = normalizeUsername(username);

  if (!key) return "";

  const paths = safeParse(safeGet(LAST_PATHS_KEY));
  const path = paths?.[key];

  return typeof path === "string" && path.startsWith("/") ? path : "";
}

/**
 * Mémorise la dernière page visitée par un utilisateur dans le back-office.
 *
 * @param {string} username - Nom d'utilisateur GIGET.
 * @param {string} path - Chemin interne (ex. "/admin/rapports/valides").
 * @returns {void}
 */
export function writeGigetLandingPath(username, path) {
  const key = normalizeUsername(username);

  if (!key || typeof path !== "string" || !path.startsWith("/")) return;

  const paths = safeParse(safeGet(LAST_PATHS_KEY)) || {};
  paths[key] = path;
  safeSet(LAST_PATHS_KEY, JSON.stringify(paths));
}

/**
 * Drapeau de bascule en cours.
 *
 * Pendant une bascule, la session du hub vient d'être créée (ou existait déjà)
 * et l'onglet va quitter giget.fr : les gardes de route doivent cesser de
 * rediriger, sinon elles arrachent l'utilisateur à l'écran de sélection
 * d'espace avant la redirection effective.
 *
 * ⚠️ Le drapeau **expire tout seul**. Une bascule avortée (navigation refusée
 * ou interrompue) le laissait actif indéfiniment : `/connexion` n'atteignait
 * plus jamais sa redirection et le formulaire restait affiché alors que la
 * session du hub était bel et bien créée.
 */
const PORTAL_SWITCH_TTL_MS = 30_000;

let switchingUntil = 0;

/** Marque le début d'une bascule d'espace. */
export function beginPortalSwitch() {
  switchingUntil = Date.now() + PORTAL_SWITCH_TTL_MS;
}

/** Indique qu'une bascule d'espace est en cours (et non expirée). */
export function isPortalSwitching() {
  return Date.now() < switchingUntil;
}

/** Termine une bascule (erreur, annulation, retour arrière). */
export function endPortalSwitch() {
  switchingUntil = 0;
}

// Filet de sécurité : si l'utilisateur revient en arrière (restauration depuis
// le cache de navigation), le drapeau ne doit pas rester actif — les gardes de
// route cesseraient alors définitivement de rediriger sans rechargement.
if (typeof window !== "undefined") {
  window.addEventListener("pageshow", () => {
    switchingUntil = 0;
  });
}

/** Efface la mémoire d'espace (déconnexion du hub). */
export function clearPortalSession() {
  try {
    localStorage.removeItem(ACTIVE_PORTAL_KEY);
    localStorage.removeItem(LAST_PATHS_KEY);
  } catch {
    // Rien à faire.
  }
}
