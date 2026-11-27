import { GIGET_USER_ROLES } from "#features/users/config/portal-access.config";
import {
  createInvalidValidationResult,
  createValidValidationResult,
} from "#shared/validation/validationResult.util";

export function validateUpdateUserInput(payload) {
  const errors = [];
  const userId = String(payload?._id || "").trim();
  const role = payload?.role ? String(payload.role).trim() : null;

  if (!userId) {
    errors.push("L'identifiant _id est requis.");
  }

  if (role && !GIGET_USER_ROLES.includes(role)) {
    errors.push(`Le rôle "${role}" n'est pas valide.`);
  }

  if (errors.length > 0) {
    return createInvalidValidationResult(errors, { _id: userId, ...(role ? { role } : {}) });
  }

  return createValidValidationResult(payload);
}
