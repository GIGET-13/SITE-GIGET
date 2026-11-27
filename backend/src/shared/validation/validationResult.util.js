export function createValidValidationResult(data = null, extras = {}) {
  return {
    isValid: true,
    errors: [],
    data,
    ...extras,
  };
}

export function createInvalidValidationResult(errors, data = null, extras = {}) {
  return {
    isValid: false,
    errors: Array.isArray(errors) ? errors : [errors],
    data,
    ...extras,
  };
}
