import {
  createInvalidValidationResult,
  createValidValidationResult,
} from "#shared/validation/validationResult.util";

export function validateRefreshInput(payload) {
  const errors = [];
  const refreshToken = String(payload?.refreshToken || "").trim();

  if (!refreshToken) {
    errors.push("Le refresh token est requis.");
  }

  if (errors.length > 0) {
    return createInvalidValidationResult(errors, { refreshToken });
  }

  return createValidValidationResult({ refreshToken });
}
