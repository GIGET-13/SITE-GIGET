const SSO_ALLOWED_GIGET_ROLES = new Set([
  "Administrateur",
  "Plomberie",
  "Plomberie-Magasinier",
  "VIAEDOMO_ONLY",
]);

const GIGET_TO_VIAEDOMO_ROLE_MAP = Object.freeze({
  Administrateur: "admin",
  Plomberie: "technicien",
  "Plomberie-Magasinier": "plombier_magasinier",
  VIAEDOMO_ONLY: "VIAEDOMO_ONLY",
});

const GIGET_TO_VIAEDOMO_USERNAME_MAPPING = Object.freeze({
  Admin: "admin",
  "TS-Hamza": "ts-hamza",
  "TS-Renaud": "ts-renaud",
  "TS-Samir": "ts-samir",
  "TS-Franck": "ts-franck",
  "TS-Oussama": "ts-oussama",
  "TS-Adel": "ts-adel",
  "TS-Rayan": "ts-rayan",
});

function normalizeValue(value) {
  return String(value || "")
    .trim()
    .toLowerCase();
}

function normalizeRoleKey(role) {
  return String(role || "")
    .trim()
    .toUpperCase();
}

export function isRoleAllowedForSso(role) {
  const normalizedRole = normalizeRoleKey(role);

  return Array.from(SSO_ALLOWED_GIGET_ROLES).some(
    (allowedRole) => normalizeRoleKey(allowedRole) === normalizedRole,
  );
}

export function mapLegacyRoleToViaedomoRole(role) {
  const normalizedRole = normalizeRoleKey(role);

  const directMatch = GIGET_TO_VIAEDOMO_ROLE_MAP[String(role || "").trim()];
  if (directMatch) {
    return directMatch;
  }

  const matchingEntry = Object.entries(GIGET_TO_VIAEDOMO_ROLE_MAP).find(
    ([legacyRole]) => normalizeRoleKey(legacyRole) === normalizedRole,
  );

  return matchingEntry?.[1] || null;
}

export function resolveViaedomoSurnameFromGigetUsername(username) {
  const rawUsername = String(username || "").trim();

  if (!rawUsername) {
    return "";
  }

  if (GIGET_TO_VIAEDOMO_USERNAME_MAPPING[rawUsername]) {
    return normalizeValue(GIGET_TO_VIAEDOMO_USERNAME_MAPPING[rawUsername]);
  }

  const lowerMap = Object.entries(GIGET_TO_VIAEDOMO_USERNAME_MAPPING).find(
    ([legacyUsername]) => normalizeValue(legacyUsername) === normalizeValue(rawUsername),
  );

  if (lowerMap?.[1]) {
    return normalizeValue(lowerMap[1]);
  }

  return normalizeValue(rawUsername);
}
