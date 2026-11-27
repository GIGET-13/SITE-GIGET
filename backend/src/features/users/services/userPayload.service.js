export function parseArrayField(value) {
  if (value === undefined || value === null || value === "") {
    return [];
  }

  if (Array.isArray(value)) {
    return value.filter((item) => String(item || "").trim() !== "");
  }

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) {
        return parsed.filter((item) => String(item || "").trim() !== "");
      }
    } catch {
      return value.trim() ? [value.trim()] : [];
    }
  }

  return [value].filter((item) => String(item || "").trim() !== "");
}

export function parseObjectField(value, fallback = {}) {
  if (value === undefined || value === null || value === "") {
    return fallback;
  }

  if (typeof value === "object" && !Array.isArray(value)) {
    return value;
  }

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed;
      }
    } catch {
      return fallback;
    }
  }

  return fallback;
}

export function normalizeEmails(value) {
  return parseArrayField(value).filter(
    (email) => typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
  );
}
