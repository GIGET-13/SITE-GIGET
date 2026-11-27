import { API_AUTH_MODES, parseApiAuthMode } from "#features/users/config/api-auth.config";
import { logWarn } from "#shared/utils/logger/log";
import { config } from "./env.config.js";

/**
 * Vérifie que la configuration minimale est présente avant d'ouvrir le port.
 *
 * Un démarrage raté vaut mieux qu'un service qui répond 500 à la première
 * connexion : `JWT_TOKEN`, `REFRESH_TOKEN_SECRET` et `SSO_SHARED_SECRET` sont
 * indispensables au trio connexion / rafraîchissement / SSO.
 *
 * @returns {void}
 * @throws {Error} Si une variable obligatoire est absente ou vide.
 */
export function validateEnv() {
  const missingVariables = [];

  if (!config.port) {
    missingVariables.push("PORT");
  }

  if (!config.mongodbUri) {
    missingVariables.push("MONGO_URI");
  }

  if (!config.auth.accessTokenSecret) {
    missingVariables.push("JWT_TOKEN");
  }

  if (!config.auth.refreshTokenSecret) {
    missingVariables.push("REFRESH_TOKEN_SECRET");
  }

  // Sans ce secret, toutes les routes /api/auth/sso/* répondent 500 : le portail
  // GIGET ne peut plus ouvrir VIAE DOMO ni API GIGET.
  if (!config.sso.sharedSecret) {
    missingVariables.push("SSO_SHARED_SECRET");
  }

  if (missingVariables.length > 0) {
    throw new Error(`Variables d'environnement manquantes: ${missingVariables.join(", ")}`);
  }

  // Une valeur inconnue de AUTH_API_MODE retomberait silencieusement sur le mode
  // tolérant (compat) : on refuse le démarrage plutôt que d'ouvrir l'API sans
  // que personne ne l'ait décidé.
  const rawApiAuthMode = String(process.env.AUTH_API_MODE ?? "").trim();

  if (rawApiAuthMode && !parseApiAuthMode(rawApiAuthMode)) {
    throw new Error(
      `AUTH_API_MODE invalide: « ${rawApiAuthMode} » (valeurs acceptées: ${Object.values(
        API_AUTH_MODES,
      ).join(", ")}).`,
    );
  }

  if (config.apiAuth.mode !== API_AUTH_MODES.ENFORCE) {
    logWarn(
      `AUTH_API_MODE=${config.apiAuth.mode} : l'API accepte encore les appels sans clé de session (identité déclarée par le client). Passer à AUTH_API_MODE=${API_AUTH_MODES.ENFORCE} après équipement du frontend.`,
    );
  }

  // Avertissement non bloquant : l'envoi d'emails échouera silencieusement.
  if (config.isProd && (!config.smtp.host || !config.smtp.user || !config.smtp.password)) {
    logWarn(
      "SMTP_HOST / SMTP_USER / SMTP_PASS (ou SMTP_AUTH_USER / SMTP_AUTH_PASSWORD) incomplets : l'envoi d'emails échouera.",
    );
  }
}
