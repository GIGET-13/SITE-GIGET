// miroir — source of truth : backend-2 `src/features/users/config/portal-access.config.js`, validation serveur autoritaire.
// Le frontend ne doit jamais décider seul des règles de rôles : toute évolution
// (nouveau rôle, nouveau préfixe) se fait côté backend et est répercutée ici.
// Le backend reste l'autorité de validation finale.

export const VIAEDOMO_ONLY_ROLE = "VIAEDOMO_ONLY";
export const TEMP_USERNAME_PREFIX = "TEMP-";
// Alias au nom backend pour parité (`VIAEDOMO_ONLY_USERNAME_PREFIX` côté serveur).
export const VIAEDOMO_ONLY_USERNAME_PREFIX = TEMP_USERNAME_PREFIX;

export const normalizeUsernameForRole = (role, username) => {
  const rawUsername = String(username || "").trim();

  if (String(role || "").trim() !== VIAEDOMO_ONLY_ROLE) {
    return rawUsername;
  }

  const withoutPrefix = rawUsername.replace(/^TEMP-/i, "");
  return `${VIAEDOMO_ONLY_USERNAME_PREFIX}${withoutPrefix}`;
};

export const isValidUsernameForRole = (role, username) => {
  if (String(role || "").trim() !== VIAEDOMO_ONLY_ROLE) {
    return true;
  }

  return String(username || "")
    .trim()
    .toUpperCase()
    .startsWith(VIAEDOMO_ONLY_USERNAME_PREFIX);
};
