import { UserModel } from "#features/users/models/user.model";

const PRESTATAIRE_ROLES = ["Prestataire", "Sous-Prestataire"];
const ADHERENT_ROLES = ["Adhérent"];
const MIN_CONTAINS_LENGTH = 3;

/**
 * Clé de comparaison insensible à la casse, aux accents et à la ponctuation.
 * Permet de rapprocher "L'ASCENSORISTE" de `L'ascensoriste`, "PACA  ASCENSEURS"
 * de `Paca_Ascenseurs` ou "A+ Solution" de `A+_solutions`.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeMatchKey(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toLowerCase();
}

function userKeys(user) {
  return [user.username, ...(user.aliases || [])]
    .map((value) => normalizeMatchKey(value))
    .filter((value) => value.length >= MIN_CONTAINS_LENGTH);
}

function buildKeyMap(users) {
  const map = new Map();

  for (const user of users) {
    for (const candidate of [user.username, ...(user.aliases || [])]) {
      const key = normalizeMatchKey(candidate);
      if (key && !map.has(key)) {
        map.set(key, user);
      }
    }
  }

  return map;
}

function buildIdMap(users) {
  return new Map(users.map((user) => [String(user._id), user]));
}

/**
 * Charge une fois les comptes utiles (prestataires et adhérents) et leurs index
 * de correspondance — partagé par l'ETL pour éviter une requête par rapport.
 *
 * @returns {Promise<{prestataires: object[], adherents: object[], prestataireKeys: Map<string, object>, adherentKeys: Map<string, object>, prestatairesById: Map<string, object>, adherentsById: Map<string, object>}>}
 */
export async function buildReserveUserIndex() {
  const users = await UserModel.find({
    role: { $in: [...PRESTATAIRE_ROLES, ...ADHERENT_ROLES] },
  })
    .select("_id username role aliases")
    .lean();

  const prestataires = users.filter((user) => PRESTATAIRE_ROLES.includes(user.role));
  const adherents = users.filter((user) => ADHERENT_ROLES.includes(user.role));

  return {
    prestataires,
    adherents,
    prestataireKeys: buildKeyMap(prestataires),
    adherentKeys: buildKeyMap(adherents),
    prestatairesById: buildIdMap(prestataires),
    adherentsById: buildIdMap(adherents),
  };
}

/**
 * Rapproche une valeur libre (nom d'utilisateur, alias, valeur Excel) d'un compte.
 *
 * Ordre : correspondance exacte normalisée → alias déclaré dans le mapping →
 * inclusion unique ("A+ Solution" ⊂ "A+_solutions"). Une inclusion ambiguë
 * (plusieurs candidats) n'est **jamais** tranchée automatiquement.
 *
 * @param {string} rawValue
 * @param {{users: object[], keyMap: Map<string, object>, overrides?: Record<string, string>}} params
 * @returns {{user: object|null, matchedBy: string|null, candidates: string[]}}
 */
export function resolveUserFromValue(rawValue, { users, keyMap, overrides = {} }) {
  const raw = String(rawValue ?? "").trim();
  const key = normalizeMatchKey(raw);

  if (!raw || !key) {
    return { user: null, matchedBy: null, candidates: [] };
  }

  const overrideTarget = overrides?.[raw] ?? overrides?.[key];
  if (overrideTarget) {
    const overrideKey = normalizeMatchKey(overrideTarget);
    const user =
      keyMap.get(overrideKey) ??
      users.find((candidate) => normalizeMatchKey(candidate.username) === overrideKey);
    if (user) {
      return { user, matchedBy: "mapping", candidates: [] };
    }
  }

  if (keyMap.has(key)) {
    return { user: keyMap.get(key), matchedBy: "exact", candidates: [] };
  }

  const candidates = users.filter((user) =>
    userKeys(user).some((candidateKey) => candidateKey.includes(key) || key.includes(candidateKey)),
  );

  if (candidates.length === 1) {
    return { user: candidates[0], matchedBy: "contains", candidates: [] };
  }

  return {
    user: null,
    matchedBy: null,
    candidates: candidates.map((user) => user.username).slice(0, 10),
  };
}

/**
 * Extrait le code adhérent du nom de fichier (`PA10092026-UNICIL-VD AE-…`).
 *
 * @param {string} name
 * @returns {string|null}
 */
export function extractAdherentCodeFromName(name) {
  const match = String(name || "").match(/^([A-Za-z]{2,3})(\d{8})-([^-]+)-/);
  return match ? match[3].trim() : null;
}

/**
 * Détermine le prestataire et l'adhérent d'un rapport : identifiants déjà
 * présents, sinon valeurs trouvées dans le fichier Excel, sinon code du nom de
 * fichier. Aucune invention : en cas d'échec l'appelant reçoit la valeur brute
 * afin de pouvoir demander une association manuelle.
 *
 * @param {object} rapport
 * @param {{index: object, overrides?: Record<string, any>, nomPrestataire?: string|null, bailleur?: string|null}} params
 * @returns {Promise<{prestataire: object|null, adherent: object|null, prestataireValue: string|null, adherentValue: string|null, prestataireMatchedBy: string|null, adherentMatchedBy: string|null, candidates: {prestataires: string[], adherents: string[]}}>}
 */
export async function resolveRapportReserveUsers(
  rapport,
  { index, overrides = {}, nomPrestataire, bailleur },
) {
  const prestataireOverrides = overrides?.prestataires || {};
  const adherentOverrides = overrides?.adherents || {};

  let prestataire = rapport?.prestataire
    ? index.prestatairesById.get(String(rapport.prestataire)) || null
    : null;
  let prestataireMatchedBy = prestataire ? "rapport" : null;
  const prestataireValue = prestataire
    ? prestataire.username
    : String(nomPrestataire || "").trim() || null;
  let prestataireCandidates = [];

  if (!prestataire && prestataireValue) {
    const resolved = resolveUserFromValue(prestataireValue, {
      users: index.prestataires,
      keyMap: index.prestataireKeys,
      overrides: prestataireOverrides,
    });
    prestataire = resolved.user;
    prestataireMatchedBy = resolved.matchedBy;
    prestataireCandidates = resolved.candidates;
  }

  let adherent = rapport?.to ? index.adherentsById.get(String(rapport.to)) || null : null;
  let adherentMatchedBy = adherent ? "rapport" : null;
  let adherentValue = adherent ? adherent.username : String(bailleur || "").trim() || null;
  let adherentCandidates = [];

  if (!adherent && adherentValue) {
    const resolved = resolveUserFromValue(adherentValue, {
      users: index.adherents,
      keyMap: index.adherentKeys,
      overrides: adherentOverrides,
    });
    adherent = resolved.user;
    adherentMatchedBy = resolved.matchedBy;
    adherentCandidates = resolved.candidates;
  }

  if (!adherent) {
    const code = extractAdherentCodeFromName(rapport?.name);
    if (code && index.adherentKeys.has(normalizeMatchKey(code))) {
      const resolved = resolveUserFromValue(code, {
        users: index.adherents,
        keyMap: index.adherentKeys,
        overrides: adherentOverrides,
      });
      if (resolved.user) {
        adherent = resolved.user;
        adherentMatchedBy = resolved.matchedBy;
        adherentValue = code;
      }
    }
  }

  return {
    prestataire,
    adherent,
    prestataireValue,
    adherentValue,
    prestataireMatchedBy,
    adherentMatchedBy,
    candidates: {
      prestataires: prestataireCandidates,
      adherents: adherentCandidates,
    },
  };
}
