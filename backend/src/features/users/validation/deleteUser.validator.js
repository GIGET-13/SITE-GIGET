import {
  createInvalidValidationResult,
  createValidValidationResult,
} from "#shared/validation/validationResult.util";

export function validateDeleteUserInput(payload) {
  const userId = String(payload?._id || "").trim();

  if (!userId) {
    return createInvalidValidationResult("L'identifiant _id est requis.", { _id: userId });
  }

  return createValidValidationResult({ _id: userId });
}
