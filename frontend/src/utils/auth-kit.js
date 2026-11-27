export function resolveAuthUser(authUserHookValue) {
  if (typeof authUserHookValue === "function") {
    return authUserHookValue() ?? null;
  }

  return authUserHookValue ?? null;
}

export function resolveIsAuthenticated(authenticatedHookValue) {
  if (typeof authenticatedHookValue === "function") {
    return Boolean(authenticatedHookValue());
  }

  return Boolean(authenticatedHookValue);
}