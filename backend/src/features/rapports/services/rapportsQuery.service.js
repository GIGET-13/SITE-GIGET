import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import { ReservesModel } from "#features/reserves/models/reserve.model";
import { UserModel } from "#features/users/models/user.model";
import { RapportsModel } from "#shared/models/rapport.model";
import { resolveStoredRapportDirectory } from "#shared/services/rapportPaths.service";
import { escapeRegex } from "#shared/utils/regex.utils";

const USER_COLLECTION = UserModel.collection.name;
const DEFAULT_SORT = { key: "date", direction: "desc" };
const ALLOWED_SORT_FIELDS = {
  name: "name",
  date: "date",
  from: "fromUsername",
  to: "toUsername",
  category: "category",
  residency: "residency",
  localisation: "localisation",
  status: "status",
};
const LOOKUP_SORT_FIELDS = new Set(["from", "to"]);
const DIRECT_SEARCH_FIELDS = ["name", "category", "residency", "localisation", "date"];
const LOOKUP_SEARCH_FIELDS = ["fromUsername", "toUsername"];
const FALLBACK_EXTENSIONS = ["pdf", "xlsx", "xls", "xlsm", "xlsb"];
/** Plafond de lignes de réserves renvoyées par rapport dans la liste. */
const RESERVE_ITEMS_LIMIT = 60;
const EXCEL_EXTENSIONS = new Set(["xlsx", "xls", "xlsm", "xlsb"]);

function normalizeArrayValue(value) {
  if (Array.isArray(value)) {
    return value.flatMap(normalizeArrayValue).filter(Boolean);
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) {
      return [];
    }

    if (
      (trimmed.startsWith("[") && trimmed.endsWith("]")) ||
      (trimmed.startsWith("{") && trimmed.endsWith("}"))
    ) {
      try {
        return normalizeArrayValue(JSON.parse(trimmed));
      } catch {
        return [trimmed];
      }
    }

    if (trimmed.includes("||")) {
      return trimmed
        .split("||")
        .map((entry) => entry.trim())
        .filter(Boolean);
    }

    if (trimmed.includes(",")) {
      return trimmed
        .split(",")
        .map((entry) => entry.trim())
        .filter(Boolean);
    }

    return [trimmed];
  }

  if (value === null || value === undefined) {
    return [];
  }

  return [String(value).trim()].filter(Boolean);
}

function normalizeDateFilter(value) {
  if (!value) {
    return null;
  }

  const raw = String(value).trim();
  if (!raw) {
    return null;
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return raw;
  }

  const match = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) {
    return raw;
  }

  const [, day, month, year] = match;
  return `${year}-${month}-${day}`;
}

function formatDateForUi(value) {
  if (!value) {
    return null;
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value.split("-").reverse().join("/");
  }

  return value;
}

function formatNullableDate(value) {
  if (!value) {
    return null;
  }

  try {
    return new Date(value).toISOString().split("T")[0].split("-").reverse().join("/");
  } catch {
    return null;
  }
}

function parseSortDirection(value) {
  if (value === 1 || value === "1" || value === "asc") {
    return 1;
  }

  return -1;
}

function resolveSortStage(sortKey, sortDirection) {
  const resolvedKey = ALLOWED_SORT_FIELDS[sortKey] || DEFAULT_SORT.key;
  const resolvedDirection = parseSortDirection(sortDirection ?? DEFAULT_SORT.direction);

  return {
    $sort: {
      [resolvedKey]: resolvedDirection,
      _id: resolvedDirection,
    },
  };
}

function buildLookupStages() {
  return [
    {
      $lookup: {
        from: USER_COLLECTION,
        localField: "from",
        foreignField: "_id",
        as: "fromUser",
      },
    },
    {
      $lookup: {
        from: USER_COLLECTION,
        localField: "to",
        foreignField: "_id",
        as: "toUser",
      },
    },
    {
      $addFields: {
        fromUsername: {
          $ifNull: [{ $arrayElemAt: ["$fromUser.username", 0] }, null],
        },
        toUsername: {
          $ifNull: [{ $arrayElemAt: ["$toUser.username", 0] }, null],
        },
      },
    },
  ];
}

function combineMatchConditions(...conditions) {
  const validConditions = conditions.filter(
    (condition) => condition && typeof condition === "object" && Object.keys(condition).length > 0,
  );

  if (validConditions.length === 0) {
    return {};
  }

  if (validConditions.length === 1) {
    return validConditions[0];
  }

  return { $and: validConditions };
}

function buildSearchCondition(search = "", { includeLookupFields = true } = {}) {
  const trimmedSearch = String(search || "").trim();
  if (!trimmedSearch) {
    return null;
  }

  const words = trimmedSearch.split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return null;
  }

  const fields = includeLookupFields
    ? [...DIRECT_SEARCH_FIELDS, ...LOOKUP_SEARCH_FIELDS]
    : DIRECT_SEARCH_FIELDS;

  return {
    $and: words.map((word) => {
      const safeRegex = new RegExp(escapeRegex(word), "i");
      return { $or: fields.map((field) => ({ [field]: safeRegex })) };
    }),
  };
}

function buildDirectMatchConditions(filters = {}) {
  const normalizedFilters = parseFilters(filters);
  const matchStage = {};
  const dateFilter = normalizeDateFilter(normalizedFilters.date);

  if (dateFilter) {
    matchStage.date = dateFilter;
  }

  const directFieldMap = {
    category: "category",
    residency: "residency",
    localisation: "localisation",
  };

  for (const [filterKey, fieldName] of Object.entries(directFieldMap)) {
    const values = normalizeArrayValue(normalizedFilters[filterKey]);
    if (values.length > 0) {
      matchStage[fieldName] = { $in: values };
    }
  }

  const extensionValues = normalizeArrayValue(normalizedFilters.extensions).map((value) =>
    value.toLowerCase(),
  );
  if (extensionValues.length > 0) {
    matchStage.extensions = { $in: extensionValues };
  }

  return matchStage;
}

function buildLookupDependentMatchConditions(filters = {}, search = "") {
  const normalizedFilters = parseFilters(filters);
  const matchStage = {};
  const fromValues = normalizeArrayValue(normalizedFilters.from);
  const toValues = normalizeArrayValue(normalizedFilters.to);

  if (fromValues.length > 0) {
    matchStage.fromUsername = { $in: fromValues };
  }

  if (toValues.length > 0) {
    matchStage.toUsername = { $in: toValues };
  }

  const searchCondition = buildSearchCondition(search);
  if (searchCondition) {
    Object.assign(matchStage, searchCondition);
  }

  return matchStage;
}

function requiresLookupFirst({ filters = {}, search = "", sort = DEFAULT_SORT.key } = {}) {
  const normalizedFilters = parseFilters(filters);
  const hasLookupFilters =
    normalizeArrayValue(normalizedFilters.from).length > 0 ||
    normalizeArrayValue(normalizedFilters.to).length > 0;

  return hasLookupFilters || Boolean(String(search || "").trim()) || LOOKUP_SORT_FIELDS.has(sort);
}

async function attachUsernamesToRapports(rawRapports = []) {
  if (!Array.isArray(rawRapports) || rawRapports.length === 0) {
    return [];
  }

  const fromIds = rawRapports.map((rapport) => rapport?.from).filter(Boolean);
  const toIds = rawRapports.map((rapport) => rapport?.to).filter(Boolean);
  const userIds = [...new Set([...fromIds, ...toIds].map((id) => id.toString()))];

  if (userIds.length === 0) {
    return rawRapports.map((rapport) => ({
      ...rapport,
      fromUsername: null,
      toUsername: null,
    }));
  }

  const users = await UserModel.find({ _id: { $in: userIds } })
    .select("_id username")
    .lean();
  const usernameMap = new Map(users.map((user) => [user._id.toString(), user.username || null]));

  return rawRapports.map((rapport) => ({
    ...rapport,
    fromUsername: rapport?.from ? usernameMap.get(rapport.from.toString()) || null : null,
    toUsername: rapport?.to ? usernameMap.get(rapport.to.toString()) || null : null,
  }));
}

/**
 * Rattache le détail des lignes de réserves aux rapports de la page courante.
 *
 * Une seule requête sur la collection `reserves` pour tous les rapports
 * détectés : la colonne « Réserve » peut ainsi afficher les libellés (et non
 * seulement un compteur) sans requête par ligne.
 *
 * @param {object[]} rawRapports
 * @returns {Promise<object[]>}
 */
async function attachReserveLinesToRapports(rawRapports = []) {
  if (!Array.isArray(rawRapports) || rawRapports.length === 0) {
    return [];
  }

  const detectedIds = rawRapports
    .filter((rapport) => (rapport?.reserveDetected ?? false) === true)
    .map((rapport) => rapport?._id)
    .filter(Boolean);

  if (detectedIds.length === 0) {
    return rawRapports.map((rapport) => ({ ...rapport, reserveItems: [] }));
  }

  const documents = await ReservesModel.find({ rapport: { $in: detectedIds } })
    .select("rapport reservesContrat reservesProprietaire")
    .lean();
  const byRapport = new Map(documents.map((document) => [String(document.rapport), document]));

  return rawRapports.map((rapport) => {
    const document = byRapport.get(String(rapport?._id));

    if (!document) {
      return { ...rapport, reserveItems: [] };
    }

    const items = [
      ...(document.reservesContrat || []).map((line) => ({
        type: "contrat",
        description: line.description || "",
        priorite: line.priorite ?? null,
        echeance: line.echeance ?? null,
        leveeLe: line.leveeLe ?? null,
      })),
      ...(document.reservesProprietaire || []).map((line) => ({
        type: "proprietaire",
        description: line.description || "",
        devisEmisLe: line.devisEmisLe ?? null,
        numDevis: line.numDevis ?? null,
        montantHT: line.montantHT ?? null,
      })),
    ].filter((line) => line.description);

    return { ...rapport, reserveItems: items.slice(0, RESERVE_ITEMS_LIMIT) };
  });
}

async function fetchFacetUsernames(field, scopeMatch = {}) {
  const ids = await RapportsModel.distinct(field, scopeMatch);
  const normalizedIds = [...new Set(ids.map((id) => id?.toString()).filter(Boolean))];

  if (normalizedIds.length === 0) {
    return [];
  }

  const users = await UserModel.find({ _id: { $in: normalizedIds } })
    .select("_id username")
    .lean();
  const usernameMap = new Map(users.map((user) => [user._id.toString(), user.username || null]));

  return cleanAndSortValues(normalizedIds.map((id) => usernameMap.get(id) || null));
}

export function parseStatuses(status, statuses) {
  const rawValues = [];

  if (status !== undefined && status !== null && status !== "") {
    rawValues.push(status);
  }

  if (statuses !== undefined && statuses !== null && statuses !== "") {
    rawValues.push(statuses);
  }

  const parsed = rawValues
    .flatMap((value) => normalizeArrayValue(value))
    .map((value) => Number.parseInt(value, 10))
    .filter((value) => Number.isInteger(value));

  return [...new Set(parsed)];
}

export function parseFilters(rawFilters) {
  if (!rawFilters) {
    return {};
  }

  if (typeof rawFilters === "string") {
    try {
      const parsed = JSON.parse(rawFilters);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }

  return rawFilters && typeof rawFilters === "object" ? rawFilters : {};
}

/**
 * Rôles disposant d'une vue globale sur l'ensemble des rapports (aucun
 * filtre de périmètre).
 *
 * @param {string|null|undefined} role
 * @returns {boolean}
 */
function isGlobalRapportRole(role) {
  const normalized = String(role || "").trim();
  if (normalized === "Administrateur" || normalized === "Consultant") {
    return true;
  }

  // Famille Plomberie (magasinier, invité inclus) : lecture globale des
  // rapports validés, en cohérence avec l'accueil `/admin/rapports/valides`.
  if (normalized === "Plomberie" || normalized.startsWith("Plomberie-")) {
    return true;
  }

  return false;
}

/**
 * Dimension de périmètre associée à un rôle non global : `to` (Adhérent)
 * ou `prestataire` (Prestataire / Sous-Prestataire).
 *
 * @param {object} user
 * @returns {string|null} Nom du champ filtré, ou `null` si aucun périmètre connu.
 */
function scopedFieldForUser(user) {
  if (!user) {
    return null;
  }

  if (user.role === "Adhérent") {
    return "to";
  }

  if (user.role === "Prestataire" || user.role === "Sous-Prestataire") {
    return "prestataire";
  }

  return null;
}

/**
 * Étend l'identifiant d'un utilisateur aux comptes partageant un alias
 * (même organisme vu sous plusieurs comptes).
 *
 * @param {object} user
 * @returns {Promise<import("mongoose").Types.ObjectId[]>}
 */
async function resolveAliasUserIds(user) {
  const ids = [user?._id];

  if (Array.isArray(user?.aliases) && user.aliases.length > 0) {
    const matchingUsers = await UserModel.find({ aliases: { $in: user.aliases } })
      .select("_id")
      .lean();

    for (const matching of matchingUsers) {
      ids.push(matching._id);
    }
  }

  const unique = [...new Set(ids.filter(Boolean).map((value) => String(value)))];
  return unique.map((value) => new mongoose.Types.ObjectId(value));
}

/**
 * Calcule le filtre de périmètre propre à un utilisateur, indépendamment des
 * statuts. Renvoie `null` pour une vue globale, ou un objet de filtre Mongo.
 *
 * @param {object|null} user
 * @returns {Promise<object|null>}
 */
/**
 * Indique si un utilisateur a accès à un rapport précis (contrôle de
 * périmètre).
 *
 * @param {object|null} user
 * @param {object|null} rapport
 * @returns {Promise<boolean>}
 */
export async function canAccessRapport(user, rapport) {
  if (!user) {
    return true;
  }

  // Rôle global : accès illimité.
  if (
    user.role === "Administrateur" ||
    user.role === "Consultant" ||
    user.role === "Plomberie" ||
    String(user.role || "").startsWith("Plomberie-")
  ) {
    return true;
  }

  const field =
    user.role === "Adhérent"
      ? "to"
      : user.role === "Prestataire" || user.role === "Sous-Prestataire"
        ? "prestataire"
        : null;

  if (!field) {
    return false;
  }

  if (!rapport || rapport[field] == null) {
    return false;
  }

  const ids = await resolveAliasUserIds(user);
  const reportValue = String(rapport[field]);
  return ids.some((id) => String(id) === reportValue);
}

export async function resolveRapportScopeMatch(user) {
  if (!user) {
    // Aucune identité vérifiée en mode compat : on laisse le filtre absent
    // (cohérent avec l'absence de filtre des listes), la production en mode
    // enforce n'atteint jamais ce cas (401 en amont).
    return null;
  }

  if (isGlobalRapportRole(user.role)) {
    return null;
  }

  const field = scopedFieldForUser(user);
  if (!field) {
    // Rôle non habilité par la matrice : refus par défaut.
    return { _id: { $in: [] } };
  }

  const ids = await resolveAliasUserIds(user);
  if (ids.length === 1) {
    return { [field]: ids[0] };
  }

  return { [field]: { $in: ids } };
}

export async function resolveRapportsScope({ status, statuses, userId }) {
  const parsedStatuses = parseStatuses(status, statuses);
  const scopeMatch = {};

  if (parsedStatuses.length === 1) {
    scopeMatch.status = parsedStatuses[0];
  } else if (parsedStatuses.length > 1) {
    scopeMatch.status = { $in: parsedStatuses };
  }

  if (!userId) {
    return { scopeMatch, user: null };
  }

  const user = await UserModel.findById(userId).lean();
  if (!user) {
    const error = new Error("Utilisateur non trouvé");
    error.statusCode = 404;
    throw error;
  }

  const userScopeMatch = await resolveRapportScopeMatch(user);
  if (userScopeMatch) {
    Object.assign(scopeMatch, userScopeMatch);
  }

  return { scopeMatch, user };
}

export function buildRapportsBasePipeline({ scopeMatch = {}, filters = {}, search = "" }) {
  const normalizedFilters = parseFilters(filters);
  const pipeline = [{ $match: scopeMatch }];

  const directMatchStage = buildDirectMatchConditions(normalizedFilters);
  if (Object.keys(directMatchStage).length > 0) {
    pipeline.push({ $match: directMatchStage });
  }

  pipeline.push(...buildLookupStages());

  const lookupMatchStage = buildLookupDependentMatchConditions(normalizedFilters, search);
  if (Object.keys(lookupMatchStage).length > 0) {
    pipeline.push({ $match: lookupMatchStage });
  }

  return pipeline;
}

function resolveExtensionsForRapport(rapport) {
  const storedExtensions = Array.isArray(rapport.extensions)
    ? rapport.extensions
        .map((extension) =>
          String(extension || "")
            .trim()
            .toLowerCase(),
        )
        .filter(Boolean)
    : [];

  if (storedExtensions.length > 0) {
    return [...new Set(storedExtensions)];
  }

  const dirPath = resolveStoredRapportDirectory(rapport.filepath || "");
  return FALLBACK_EXTENSIONS.filter((extension) => {
    const fullPath = path.join(dirPath, `${rapport.name}.${extension}`);
    return fs.existsSync(fullPath);
  });
}

function resolveFileSizes(rapport, extensions) {
  const dirPath = resolveStoredRapportDirectory(rapport.filepath || "");
  let pdfSize = null;
  let excelSize = null;

  for (const extension of extensions) {
    const fullPath = path.join(dirPath, `${rapport.name}.${extension}`);
    if (!fs.existsSync(fullPath)) {
      continue;
    }

    try {
      const stats = fs.statSync(fullPath);
      const sizeKb = Math.round(stats.size / 1024);
      if (extension === "pdf") {
        pdfSize = sizeKb;
      } else if (EXCEL_EXTENSIONS.has(extension)) {
        excelSize = sizeKb;
      }
    } catch {}
  }

  return { pdfSize, excelSize };
}

export function formatRapports(rawRapports = []) {
  return rawRapports.map((rapport) => {
    const extensions = resolveExtensionsForRapport(rapport);
    const { pdfSize, excelSize } = resolveFileSizes(rapport, extensions);

    return {
      _id: rapport._id.toString(),
      name: rapport.name,
      errors: rapport.errors || [],
      category: rapport.category || null,
      residency: rapport.residency || null,
      localisation: rapport.localisation || null,
      status: rapport.status,
      date: formatDateForUi(rapport.date),
      date_email: formatNullableDate(rapport.date_email),
      date_relance_email: formatNullableDate(rapport.date_relance_email),
      from: rapport.fromUsername || null,
      to: rapport.toUsername || null,
      extensions,
      pdfSize,
      excelSize,
      type: rapport.type || null,
      prestataire_name: rapport.prestataire_name || null,
      reserve_detected: (rapport?.reserveDetected ?? false) === true,
      reserve_prestataire_name: rapport?.reservePrestataireName ?? null,
      reserve_adherent_name: rapport?.reserveAdherentName ?? null,
      reserve_lines: (rapport?.reserveLines ?? 0) || 0,
      reserve_sync_status: rapport?.reserveSyncStatus ?? "none",
      reserve_sync_message: rapport?.reserveSyncMessage ?? null,
      reserve_checked_at: formatNullableDate(rapport?.reserveCheckedAt ?? null),
      reserve_items: Array.isArray(rapport.reserveItems) ? rapport.reserveItems : [],
    };
  });
}

function cleanAndSortValues(values = [], formatter = (value) => value) {
  return [
    ...new Set(
      values
        .map(formatter)
        .filter((value) => value !== null && value !== undefined && value !== ""),
    ),
  ].sort((left, right) => String(left).localeCompare(String(right), "fr", { sensitivity: "base" }));
}

export async function fetchRapports({
  scopeMatch = {},
  filters = {},
  search = "",
  sort = DEFAULT_SORT.key,
  sortDirection = DEFAULT_SORT.direction,
  page,
  limit,
  paginated = false,
}) {
  const useLookupFirst = requiresLookupFirst({ filters, search, sort });

  if (!useLookupFirst) {
    const directMatch = buildDirectMatchConditions(filters);
    const matchQuery = combineMatchConditions(scopeMatch, directMatch);
    const requestedLimit = Math.max(1, Number.parseInt(limit, 10) || 10);
    const requestedPage = Math.max(1, Number.parseInt(page, 10) || 1);

    if (!paginated) {
      const directPipeline = [];
      if (Object.keys(matchQuery).length > 0) {
        directPipeline.push({ $match: matchQuery });
      }
      directPipeline.push(resolveSortStage(sort, sortDirection));

      const rapports = await RapportsModel.aggregate(directPipeline);
      const rapportsWithUsernames = await attachUsernamesToRapports(rapports);
      const rapportsWithReserves = await attachReserveLinesToRapports(rapportsWithUsernames);
      return { data: formatRapports(rapportsWithReserves) };
    }

    const total = await RapportsModel.countDocuments(matchQuery);
    const totalPages = Math.max(1, Math.ceil(total / requestedLimit));
    const safePage = Math.min(requestedPage, totalPages);
    const skip = (safePage - 1) * requestedLimit;

    const directPipeline = [];
    if (Object.keys(matchQuery).length > 0) {
      directPipeline.push({ $match: matchQuery });
    }
    directPipeline.push(resolveSortStage(sort, sortDirection));
    directPipeline.push({ $skip: skip });
    directPipeline.push({ $limit: requestedLimit });

    const rapports = await RapportsModel.aggregate(directPipeline);
    const rapportsWithUsernames = await attachUsernamesToRapports(rapports);
    const rapportsWithReserves = await attachReserveLinesToRapports(rapportsWithUsernames);

    return {
      data: formatRapports(rapportsWithReserves),
      total,
      page: safePage,
      limit: requestedLimit,
      totalPages,
    };
  }

  const basePipeline = buildRapportsBasePipeline({ scopeMatch, filters, search });
  const dataPipeline = [...basePipeline, resolveSortStage(sort, sortDirection)];

  if (!paginated) {
    const rapports = await RapportsModel.aggregate(dataPipeline);
    const rapportsWithReserves = await attachReserveLinesToRapports(rapports);
    return { data: formatRapports(rapportsWithReserves) };
  }

  const requestedLimit = Math.max(1, Number.parseInt(limit, 10) || 10);
  const requestedPage = Math.max(1, Number.parseInt(page, 10) || 1);
  const countResult = await RapportsModel.aggregate([...basePipeline, { $count: "total" }]);

  const total = countResult[0]?.total || 0;
  const totalPages = Math.max(1, Math.ceil(total / requestedLimit));
  const safePage = Math.min(requestedPage, totalPages);
  const skip = (safePage - 1) * requestedLimit;

  const rapports = await RapportsModel.aggregate([
    ...dataPipeline,
    { $skip: skip },
    { $limit: requestedLimit },
  ]);

  const rapportsWithReserves = await attachReserveLinesToRapports(rapports);

  return {
    data: formatRapports(rapportsWithReserves),
    total,
    page: safePage,
    limit: requestedLimit,
    totalPages,
  };
}

export async function fetchRapportsFacets({ scopeMatch = {} }) {
  const matchStages = Object.keys(scopeMatch).length > 0 ? [{ $match: scopeMatch }] : [];

  const [baseFacetsResult, fromUsernames, toUsernames] = await Promise.all([
    RapportsModel.aggregate([
      ...matchStages,
      {
        $group: {
          _id: null,
          date: { $addToSet: "$date" },
          category: { $addToSet: "$category" },
          residency: { $addToSet: "$residency" },
          localisation: { $addToSet: "$localisation" },
          extensionsNested: { $push: "$extensions" },
        },
      },
      {
        $project: {
          _id: 0,
          date: 1,
          category: 1,
          residency: 1,
          localisation: 1,
          extensions: {
            $reduce: {
              input: "$extensionsNested",
              initialValue: [],
              in: {
                $setUnion: ["$$value", { $ifNull: ["$$this", []] }],
              },
            },
          },
        },
      },
    ]),
    fetchFacetUsernames("from", scopeMatch),
    fetchFacetUsernames("to", scopeMatch),
  ]);

  const facets = baseFacetsResult?.[0] || {};

  return {
    date: cleanAndSortValues(facets?.date || [], formatDateForUi),
    from: fromUsernames,
    to: toUsernames,
    category: cleanAndSortValues(facets?.category || []),
    residency: cleanAndSortValues(facets?.residency || []),
    localisation: cleanAndSortValues(facets?.localisation || []),
    extensions: cleanAndSortValues(facets?.extensions || [], (value) =>
      String(value || "")
        .trim()
        .toLowerCase(),
    ),
  };
}
