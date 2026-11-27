import pino from "pino";
import { config } from "#config/env/env.config";

const isProduction = config.nodeEnv === "production";

/**
 * Clés dont la valeur ne doit jamais être écrite en clair dans un journal :
 * identifiants, jetons et en-têtes d'authentification pouvant se retrouver
 * dans les données journalisées (erreur, corps de requête, session Mongo).
 */
const SENSITIVE_KEYS = [
  "password",
  "passwordHash",
  "token",
  "accessToken",
  "refreshToken",
  "resetToken",
  "secret",
  "sharedSecret",
  "authorization",
  "cookie",
  "api-key",
  "apiKey",
];

/**
 * `pino.redact` n'accepte que des chemins explicites : on couvre chaque clé
 * sensible à la racine puis jusqu'à `REDACT_DEPTH` niveaux d'imbrication
 * (`*.password`, `*.*.password`, …), ce qui couvre les structures réellement
 * journalisées (erreur, `details`, requête, en-têtes).
 */
const REDACT_DEPTH = 6;

const REDACT_PATHS = SENSITIVE_KEYS.flatMap((key) => {
  const paths = [key];
  let prefix = "";

  for (let depth = 1; depth <= REDACT_DEPTH; depth += 1) {
    prefix = `${prefix}*.`;
    paths.push(`${prefix}${key}`);
  }

  return paths;
});

const logger = pino({
  redact: {
    paths: REDACT_PATHS,
    censor: "[REDACTED]",
  },
  ...(isProduction
    ? {}
    : {
        transport: {
          target: "pino-pretty",
          options: {
            translateTime: "dd/mm/yyyy HH:MM",
            ignore: "pid,hostname",
            colorize: true,
            errorLikeObjectKeys: ["err", "error"],
          },
        },
      }),
});

export const logInfo = (message) => logger.info(message);
export const logWarn = (message) => logger.warn(message);
export const logError = (message, error = null) => {
  if (error) {
    logger.error({ err: error }, message);
    return;
  }
  logger.error(message);
};

export { logger };
