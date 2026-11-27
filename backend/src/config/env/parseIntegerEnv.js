export function parseIntegerEnv(value, fallback) {
  if (value === undefined || value === null || value === "") {
    return fallback;
  }

  const parsedValue = Number.parseInt(String(value), 10);

  return Number.isNaN(parsedValue) ? fallback : parsedValue;
}
