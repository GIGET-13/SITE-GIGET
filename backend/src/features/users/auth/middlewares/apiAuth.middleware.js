import { config } from "#config/env/env.config";
import {
  API_AUTH_MODES,
  isApiAuthException,
  normalizeApiPath,
} from "#features/users/config/api-auth.config";
import { UserModel } from "#features/users/models/user.model";
import { logWarn } from "#shared/utils/logger/log";
import { verifyAccessToken } from "../services/tokens/jwt.service.js";

/** Message renvoyé quand aucun jeton n'est présenté (mode `enforce`). */
export const AUTH_REQUIRED_MESSAGE = "Authentification requise pour cette route.";
/** Message renvoyé quand le jeton présenté est illisible, expiré ou d'un autre type. */
export const INVALID_SESSION_MESSAGE = "Session invalide ou expirée.";
/** Message renvoyé quand le jeton est valide mais que le compte n'existe plus. */
export const SESSION_NOT_FOUND_MESSAGE = "Session introuvable.";

// Une ligne par route concernée suffit à établir la liste du travail restant
// (frontend à équiper) sans noyer les journaux d'exploitation.
const warnedUnauthenticatedRoutes = new Set();
const warnedLegacyIdentityRoutes = new Set();

/**
 * Lit l'en-tête `Authorization: Bearer <jeton>`.
 *
 * @param {import("express").Request["headers"]} headers
 * @returns {string|null}
 */
export function readBearerToken(headers) {
  const authHeader = String(headers?.authorization || "");

  if (!authHeader.startsWith("Bearer ")) {
    return null;
  }

  const token = authHeader.slice("Bearer ".length).trim();
  return token || null;
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function pickNonEmptyString(...values) {
  for (const value of values) {
    if (isNonEmptyString(value)) {
      return value.trim();
    }
  }

  return null;
}

async function resolveSessionUser(token) {
  let decoded;

  try {
    decoded = verifyAccessToken(token);
  } catch {
    return { error: "invalid" };
  }

  const userId = decoded?.sub;
  const user = userId ? await UserModel.findById(userId).select("-password").lean() : null;

  if (!user) {
    return { error: "missing" };
  }

  return { user };
}

/**
 * Garde d'authentification de l'API : vérifie la clé de session présentée et
 * publie l'identité vérifiée dans `req.user`.
 *
 * Comportement selon `config.apiAuth.mode` :
 * - `enforce` : refuse par `401` tout appel sans jeton valide ;
 * - `compat`  : accepte les appels sans jeton (identité déclarée par le client,
 *   voir `resolveRequestIdentity`) et journalise la route une fois.
 *
 * Un jeton **présenté mais invalide** est refusé dans les deux modes : on ne
 * retombe jamais sur une identité fournie par le client.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} next
 */
export async function requireApiAuth(req, res, next) {
  // Les requêtes de vérification d'origine (CORS preflight) ne portent jamais
  // d'en-tête Authorization : elles sont traitées par le middleware CORS.
  if (req.method === "OPTIONS") {
    next();
    return;
  }

  if (isApiAuthException(req.method, req.originalUrl)) {
    next();
    return;
  }

  const token = readBearerToken(req.headers);

  if (!token) {
    if (config.apiAuth.mode === API_AUTH_MODES.ENFORCE) {
      res.status(401).json({ success: false, message: AUTH_REQUIRED_MESSAGE });
      return;
    }

    if (config.apiAuth.logMissingToken) {
      const routeKey = `${req.method} ${normalizeApiPath(req.originalUrl)}`;

      if (!warnedUnauthenticatedRoutes.has(routeKey)) {
        warnedUnauthenticatedRoutes.add(routeKey);
        logWarn(
          `auth (compat) : appel sans jeton sur ${routeKey} — jeton à ajouter côté appelant avant de passer AUTH_API_MODE=enforce.`,
        );
      }
    }

    next();
    return;
  }

  const session = await resolveSessionUser(token);

  if (session.error === "missing") {
    res.status(401).json({ success: false, message: SESSION_NOT_FOUND_MESSAGE });
    return;
  }

  if (session.error) {
    res.status(401).json({ success: false, message: INVALID_SESSION_MESSAGE });
    return;
  }

  req.user = session.user;
  req.authSource = "token";
  next();
}

/**
 * Identité de l'appelant pour les contrôleurs, par ordre de confiance :
 *
 * 1. `token` — identité vérifiée par le serveur (`req.user`, issue du jeton) ;
 * 2. `legacy-compat` — identité **déclarée par le client** (`userId`/`id` et
 *    `role` du corps ou de la requête). ⚠️ DÉPRÉCIÉ : toléré uniquement en mode
 *    `compat`, pour ne pas casser les appels qui précèdent l'équipement du
 *    frontend. Aucun nouveau contrôle ne doit s'appuyer sur cette source ;
 * 3. `none` — aucune identité disponible : les contrôleurs refusent.
 *
 * @param {import("express").Request} req
 * @returns {{source: "token"|"legacy-compat"|"none", userId: string|null, role: string|null, username: string|null, user: object|null}}
 */

/**
 * Garde dédiée aux **fichiers statiques** (`/documents/*`, `/images/*`).
 *
 * Contrairement à la garde de l'API complète (`requireApiAuth`), cette garde
 * est **toujours appliquée en refus sans clé de session**, indépendamment de
 * `AUTH_API_MODE` : les fichiers statiques ne sont jamais livrés sur une
 * identité déclarée par le client (pas de période de compatibilité).
 * La présentation d'un jeton est requise, sans token valide ou avec un jeton
 * invalide la requête est refusée en `401` (message `AUTH_REQUIRED_MESSAGE`
 * ou `INVALID_SESSION_MESSAGE`).
 *
 * Le préflight CORS `OPTIONS` est laissé passer (il ne porte pas d'en-tête
 * `Authorization`).
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} next
 */
export async function requireStaticAssetAuth(req, res, next) {
  if (req.method === "OPTIONS") {
    next();
    return;
  }

  const token = readBearerToken(req.headers);
  if (!token) {
    res.status(401).json({ success: false, message: AUTH_REQUIRED_MESSAGE });
    return;
  }

  await requireApiAuth(req, res, next);
}

export function resolveRequestIdentity(req) {
  if (req?.user) {
    return {
      source: "token",
      userId: String(req.user._id),
      role: req.user.role || null,
      username: req.user.username || null,
      user: req.user,
    };
  }

  if (config.apiAuth.mode === API_AUTH_MODES.ENFORCE) {
    return { source: "none", userId: null, role: null, username: null, user: null };
  }

  const userId = pickNonEmptyString(
    req?.body?.userId,
    req?.query?.userId,
    req?.body?.id,
    req?.query?.id,
  );
  const role = pickNonEmptyString(req?.body?.role, req?.query?.role);

  if (!userId && !role) {
    return { source: "none", userId: null, role: null, username: null, user: null };
  }

  if (config.apiAuth.logCompatIdentity) {
    const routeKey = `${req.method} ${normalizeApiPath(req.originalUrl)}`;

    if (!warnedLegacyIdentityRoutes.has(routeKey)) {
      warnedLegacyIdentityRoutes.add(routeKey);
      logWarn(
        `auth (compat) : identité déclarée par le client acceptée sur ${routeKey} — à supprimer après équipement du frontend.`,
      );
    }
  }

  return { source: "legacy-compat", userId, role, username: null, user: null };
}
