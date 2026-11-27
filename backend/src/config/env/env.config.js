import { DEFAULT_API_AUTH_MODE, parseApiAuthMode } from "#features/users/config/api-auth.config";
import { parseBooleanEnv } from "./parseBooleanEnv.js";
import { parseCorsOrigins } from "./parseCorsOrigins.util.js";
import { parseIntegerEnv } from "./parseIntegerEnv.js";

export const config = {
  appName: "giget-backend",
  nodeEnv: process.env.NODE_ENV || "development",
  appEnv: process.env.APP_ENV || "local",
  isProd: (process.env.NODE_ENV || "development") === "production",
  port: parseIntegerEnv(process.env.PORT, 8000),
  mongodbUri: String(process.env.MONGO_URI || "").trim(),
  corsOrigins: parseCorsOrigins(process.env.CORS_ORIGINS, []),
  allowNullOrigin: parseBooleanEnv(process.env.ALLOW_NULL_ORIGIN, false),
  enableHelmet: parseBooleanEnv(process.env.ENABLE_HELMET, true),
  bodyLimitMb: parseIntegerEnv(process.env.BODY_LIMIT_MB, 1000),
  apiAuth: {
    // compat (défaut) : les appels sans jeton restent acceptés le temps que le
    // frontend présente sa clé de session ; enforce : 401 hors exceptions
    // publiques déclarées dans features/users/config/api-auth.config.js.
    mode: parseApiAuthMode(process.env.AUTH_API_MODE) || DEFAULT_API_AUTH_MODE,
    logCompatIdentity: parseBooleanEnv(process.env.AUTH_API_LOG_COMPAT_IDENTITY, true),
    logMissingToken: parseBooleanEnv(process.env.AUTH_API_LOG_MISSING_TOKEN, true),
  },
  staticPaths: {
    imagesDir: String(process.env.STATIC_IMAGES_DIR || "./img/users").trim(),
    documentsDir: String(process.env.STATIC_DOCUMENTS_DIR || "./documents").trim(),
    logsDir: String(process.env.STATIC_LOGS_DIR || "./logs").trim(),
  },
  rapports: {
    aaSiteSourceDir: String(
      process.env.RAPPORTS_AA_SITE_SOURCE_DIR ||
        "\\\\192.168.11.210\\l\\AA SITE\\Rapports en attente",
    ).trim(),
  },
  users: {
    passwordsWorkbookPath: String(process.env.USERS_PASSWORDS_XLSX_PATH || "").trim(),
  },
  auth: {
    accessTokenSecret: String(process.env.JWT_TOKEN || "").trim(),
    refreshTokenSecret: String(process.env.REFRESH_TOKEN_SECRET || "").trim(),
    accessTokenTtl: String(process.env.JWT_EXPIRATION || "1d").trim(),
    refreshTokenTtl: String(process.env.REFRESH_TOKEN_EXPIRATION || "7d").trim(),
  },
  sso: {
    sharedSecret: String(process.env.SSO_SHARED_SECRET || "").trim(),
    ticketExpiresIn: String(process.env.SSO_TICKET_EXPIRES_IN || "180s").trim(),
    ticketIssuer: String(process.env.SSO_TICKET_ISSUER || "giget.fr").trim(),
    viaedomoAudience: String(process.env.SSO_TICKET_AUDIENCE || "viaedomo.giget.fr").trim(),
    viaedomoPortalUrl: String(process.env.VIAEDOMO_PORTAL_URL || "https://viaedomo.giget.fr")
      .trim()
      .replace(/\/+$/, ""),
    apiGigetAudience: String(process.env.API_GIGET_SSO_AUDIENCE || "api.giget.fr").trim(),
    apiGigetPortalUrl: String(process.env.API_GIGET_PORTAL_URL || "https://api.giget.fr")
      .trim()
      .replace(/\/+$/, ""),
  },
  smtp: {
    host: String(process.env.SMTP_HOST || "").trim(),
    port: parseIntegerEnv(process.env.SMTP_PORT, 587),
    secure: String(process.env.SMTP_SECURE || "false").trim(),
    from: String(
      process.env.SMTP_FROM || process.env.SMTP_USER || process.env.SMTP_AUTH_USER || "",
    ).trim(),
    user: String(process.env.SMTP_USER || process.env.SMTP_AUTH_USER || "").trim(),
    password: String(process.env.SMTP_PASS || process.env.SMTP_AUTH_PASSWORD || "").trim(),
  },
};
