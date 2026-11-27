import {
  createInvalidValidationResult,
  createValidValidationResult,
} from "#shared/validation/validationResult.util";

export function validateLoginInput(payload) {
  const errors = [];
  const username = String(payload?.username || "").trim();
  const password = String(payload?.password || "");

  if (!username) {
    errors.push("Le nom d'utilisateur est requis.");
  }

  if (!password) {
    errors.push("Le mot de passe est requis.");
  }

  if (errors.length > 0) {
    return createInvalidValidationResult(errors, { username, password });
  }

  return createValidValidationResult({ username, password });
}
