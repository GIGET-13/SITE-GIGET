import { GIGET_USER_ROLES } from "#features/users/config/portal-access.config";
import {
  createInvalidValidationResult,
  createValidValidationResult,
} from "#shared/validation/validationResult.util";

export function validateCreateUserInput(payload) {
  const errors = [];
  const username = String(payload?.username || "").trim();
  const password = String(payload?.password || "");
  const role = String(payload?.role || "").trim();
  const emails = payload?.emails;

  if (!username) {
    errors.push("Le nom d'utilisateur est requis.");
  }

  if (!password) {
    errors.push("Le mot de passe est requis.");
  }

  if (!role) {
    errors.push("Le rôle est requis.");
  } else if (!GIGET_USER_ROLES.includes(role)) {
    errors.push(`Le rôle "${role}" n'est pas valide.`);
  }

  if (emails === undefined || emails === null || emails === "") {
    errors.push("Le champ emails est requis.");
  }

  if (errors.length > 0) {
    return createInvalidValidationResult(errors, {
      username,
      password,
      role,
      emails,
    });
  }

  return createValidValidationResult(payload);
}
