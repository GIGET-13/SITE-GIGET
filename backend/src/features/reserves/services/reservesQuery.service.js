import mongoose from "mongoose";
import { UserModel } from "#features/users/models/user.model";
import { RapportsModel } from "#shared/models/rapport.model";
import { escapeRegex } from "#shared/utils/regex.utils";
import { ReservesModel } from "../models/reserve.model.js";

const RAPPORTS_COLLECTION = RapportsModel.collection.name;
const USER_COLLECTION = UserModel.collection.name;

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 200;
const MAX_APPAREIL_VISITS = 500;
const MAX_FACET_VALUES = 2000;
const SUMMARY_RESIDENCE_LIMIT = 500;

export const VIEWER_ROLES = Object.freeze({
  PRESTATAIRE: "Prestataire",
  SOUS_PRESTATAIRE: "Sous-Prestataire",
  ADHERENT: "Adhérent",
  ADMINISTRATEUR: "Administrateur",
  CONSULTANT: "Consultant",
});

const PRESTATAIRE_ROLES = new Set([VIEWER_ROLES.PRESTATAIRE, VIEWER_ROLES.SOUS_PRESTATAIRE]);
const VIEWER_ROLE_VALUES = new Set([
  ...PRESTATAIRE_ROLES,
  VIEWER_ROLES.ADHERENT,
  VIEWER_ROLES.ADMINISTRATEUR,
  VIEWER_ROLES.CONSULTANT,
]);

const SORT_FIELDS = Object.freeze({
  dateVisite: "dateVisite",
  residence: "residency",
  localisation: "localisation",
  ville: "ville",
  cp: "cp",
  exercice: "exercice",
  typeDeDiag: "typeDeDiag",
  prestataire: "prestataireUsername",
  adherent: "adherentUsername",
  // Alias : les clés de colonnes du datatable (nom du champ exposé au client).
  prestataireUsername: "prestataireUsername",
  adherentUsername: "adherentUsername",
  residency: "residency",
  montantHTTotal: "montantHTTotal",
  nbReserves: "nbContrat",
  nbProprietaire: "nbProprietaire",
  progression: "progression",
  montantHT: "montantHTTotal",
});

const DEFAULT_SORT = { key: "dateVisite", direction: "desc" };

/** Lignes contrat : `leveeLe` renseigné = levée, sinon en attente. */
const CONTRAT_STATUSES = {
  levee: { field: "leveeLe", expectFilled: true },
  en_attente: { field: "leveeLe", expectFilled: false },
};

/** Lignes propriétaire : `devisEmisLe` renseigné = devis émis. */
const PROPRIETAIRE_STATUSES = {
  devis_emis: { field: "devisEmisLe", expectFilled: true },
  devis_en_attente: { field: "devisEmisLe", expectFilled: false },
};

/**
 * Normalise une valeur de filtre en tableau de chaînes non vides.
 * Accepte un tableau, une chaîne JSON, "a||b" ou "a,b" (convention rapports).
 *
 * @param {unknown} value
 * @returns {string[]}
 */
export function normalizeArrayValue(value) {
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

    return [trimmed];
  }

  if (value === null || value === undefined) {
    return [];
  }

  return [String(value).trim()].filter(Boolean);
}

/**
 * Accepte un objet de filtres ou sa forme sérialisée en JSON.
 *
 * @param {unknown} rawFilters
 * @returns {Record<string, unknown>}
 */
export function parseReserveFilters(rawFilters) {
  if (!rawFilters) {
    return {};
  }

  if (typeof rawFilters === "object") {
    return rawFilters;
  }

  try {
    const parsed = JSON.parse(String(rawFilters));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function parseDate(value) {
  const raw = String(value || "").trim();
  if (!raw) {
    return null;
  }

  const french = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const normalized = french ? `${french[3]}-${french[2]}-${french[1]}` : raw;
  const parsed = new Date(normalized);

  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function parseSortDirection(value) {
  return value === 1 || value === "1" || value === "asc" ? 1 : -1;
}

/**
 * Détermine le périmètre de lecture : un prestataire ne voit que ses réserves,
 * un adhérent que celles de ses prestataires, un administrateur et un consultant
 * voient l'intégralité des réserves. Tout autre rôle est refusé.
 *
 * @param {{id?: string, role?: string}} params
 * @returns {{scope?: object, role?: string, error?: {status: number, message: string}}}
 */
export function resolveViewerScope({ id, role }) {
  const normalizedRole = String(role || "").trim();

  if (!VIEWER_ROLE_VALUES.has(normalizedRole)) {
    return {
      error: {
        status: 403,
        message: "Rôle non autorisé pour la consultation des réserves.",
      },
    };
  }

  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    return { error: { status: 400, message: "Identifiant utilisateur invalide ou manquant." } };
  }

  // L'administrateur et le consultant consultent l'intégralité des réserves :
  // aucun filtre de périmètre.
  if (
    normalizedRole === VIEWER_ROLES.ADMINISTRATEUR ||
    normalizedRole === VIEWER_ROLES.CONSULTANT
  ) {
    return { role: normalizedRole, scope: {} };
  }

  const objectId = new mongoose.Types.ObjectId(id);

  return {
    role: normalizedRole,
    scope: PRESTATAIRE_ROLES.has(normalizedRole)
      ? { prestataire: objectId }
      : { adherent: objectId },
  };
}

function buildStatusConditions(statuses) {
  const conditions = [];

  for (const status of statuses) {
    const contrat = CONTRAT_STATUSES[status];
    if (contrat) {
      conditions.push({
        reservesContrat: {
          $elemMatch: contrat.expectFilled
            ? { [contrat.field]: { $ne: null } }
            : { [contrat.field]: null },
        },
      });
      continue;
    }

    const proprietaire = PROPRIETAIRE_STATUSES[status];
    if (proprietaire) {
      conditions.push({
        reservesProprietaire: {
          $elemMatch: proprietaire.expectFilled
            ? { [proprietaire.field]: { $ne: null } }
            : { [proprietaire.field]: null },
        },
      });
    }
  }

  return conditions;
}

function buildDirectMatch(filters = {}, { forLines = false } = {}) {
  const match = {};

  for (const [key, field] of Object.entries({
    ville: "ville",
    cp: "cp",
    exercice: "exercice",
    typeDeDiag: "typeDeDiag",
    numInstallation: "numInstallation",
  })) {
    const values = normalizeArrayValue(filters[key]);
    if (values.length > 0) {
      match[field] = { $in: values };
    }
  }

  const dateFrom = parseDate(filters.dateVisiteFrom);
  const dateTo = parseDate(filters.dateVisiteTo);
  if (dateFrom || dateTo) {
    match.dateVisite = {};
    if (dateFrom) match.dateVisite.$gte = dateFrom;
    if (dateTo) {
      const end = new Date(dateTo);
      end.setHours(23, 59, 59, 999);
      match.dateVisite.$lte = end;
    }
  }

  // En mode « lignes », le statut est filtré après l'éclatement : la condition
  // ligne à ligne y est plus juste qu'un `$elemMatch` au niveau du document.
  if (!forLines) {
    const statuses = normalizeArrayValue(filters.statut);
    const conditions = buildStatusConditions(statuses);
    if (conditions.length > 0) {
      match.$or = conditions;
    }
  }

  return match;
}

function buildLookupMatch(filters = {}, search = "") {
  const match = {};

  const residences = normalizeArrayValue(filters.residence);
  if (residences.length > 0) {
    match.residency = { $in: residences };
  }

  const localisations = normalizeArrayValue(filters.localisation);
  if (localisations.length > 0) {
    match.localisation = { $in: localisations };
  }

  const prestataires = normalizeArrayValue(filters.prestataire);
  if (prestataires.length > 0) {
    match.prestataireUsername = { $in: prestataires };
  }

  const adherents = normalizeArrayValue(filters.adherent);
  if (adherents.length > 0) {
    match.adherentUsername = { $in: adherents };
  }

  const rapportStatuses = normalizeArrayValue(filters.rapportStatus)
    .map((value) => Number.parseInt(value, 10))
    .filter(Number.isInteger);
  if (rapportStatuses.length > 0) {
    match.rapportStatus = { $in: rapportStatuses };
  }

  const term = String(search || "").trim();
  if (term) {
    const regex = new RegExp(escapeRegex(term), "i");
    match.$or = [
      { adresse: regex },
      { suiteAdresse: regex },
      { ville: regex },
      { cp: regex },
      { numInstallation: regex },
      { designation: regex },
      { nomPrestataire: regex },
      { bailleur: regex },
      { residency: regex },
      { localisation: regex },
      { "reservesContrat.description": regex },
      { "reservesProprietaire.description": regex },
    ];
  }

  return match;
}

function buildAggregateStage() {
  return {
    $addFields: {
      nbContrat: { $size: { $ifNull: ["$reservesContrat", []] } },
      nbContratLevees: {
        $size: {
          $filter: {
            input: { $ifNull: ["$reservesContrat", []] },
            as: "line",
            cond: { $ne: ["$$line.leveeLe", null] },
          },
        },
      },
      nbProprietaire: { $size: { $ifNull: ["$reservesProprietaire", []] } },
      nbDevisEmis: {
        $size: {
          $filter: {
            input: { $ifNull: ["$reservesProprietaire", []] },
            as: "line",
            cond: { $ne: ["$$line.devisEmisLe", null] },
          },
        },
      },
      montantHTTotal: {
        $sum: {
          $map: {
            input: { $ifNull: ["$reservesProprietaire", []] },
            as: "line",
            in: { $ifNull: ["$$line.montantHT", 0] },
          },
        },
      },
    },
  };
}

function buildProgressionStage() {
  return {
    $addFields: {
      progression: {
        $cond: [
          { $gt: [{ $add: ["$nbContrat", "$nbProprietaire"] }, 0] },
          {
            $divide: [
              { $add: ["$nbContratLevees", "$nbDevisEmis"] },
              { $add: ["$nbContrat", "$nbProprietaire"] },
            ],
          },
          0,
        ],
      },
    },
  };
}

/**
 * Pipeline commun : périmètre, filtres directs, jointures rapport + comptes.
 *
 * @param {{scope: object, filters?: object, search?: string, forLines?: boolean}} params
 * @returns {object[]}
 */
export function buildReserveBasePipeline({ scope, filters = {}, search = "", forLines = false }) {
  const pipeline = [{ $match: scope }];

  const directMatch = buildDirectMatch(filters, { forLines });
  if (Object.keys(directMatch).length > 0) {
    pipeline.push({ $match: directMatch });
  }

  pipeline.push({
    $addFields: {
      rapportObjectId: {
        $convert: { input: "$rapport", to: "objectId", onError: null, onNull: null },
      },
    },
  });
  pipeline.push({
    $lookup: {
      from: RAPPORTS_COLLECTION,
      localField: "rapportObjectId",
      foreignField: "_id",
      as: "rapportData",
    },
  });
  pipeline.push({ $unwind: { path: "$rapportData", preserveNullAndEmptyArrays: true } });
  pipeline.push({
    $lookup: {
      from: USER_COLLECTION,
      localField: "prestataire",
      foreignField: "_id",
      as: "prestataireData",
    },
  });
  pipeline.push({
    $lookup: {
      from: USER_COLLECTION,
      localField: "adherent",
      foreignField: "_id",
      as: "adherentData",
    },
  });
  pipeline.push({
    $addFields: {
      residency: { $ifNull: ["$rapportData.residency", null] },
      localisation: { $ifNull: ["$rapportData.localisation", null] },
      rapportStatus: { $ifNull: ["$rapportData.status", null] },
      rapportName: { $ifNull: ["$rapportData.name", null] },
      rapportExtensions: { $ifNull: ["$rapportData.extensions", []] },
      prestataireUsername: { $ifNull: [{ $arrayElemAt: ["$prestataireData.username", 0] }, null] },
      adherentUsername: { $ifNull: [{ $arrayElemAt: ["$adherentData.username", 0] }, null] },
    },
  });

  const lookupMatch = buildLookupMatch(filters, search);
  if (Object.keys(lookupMatch).length > 0) {
    pipeline.push({ $match: lookupMatch });
  }

  pipeline.push(buildAggregateStage(), buildProgressionStage());

  return pipeline;
}

const VISITES_PROJECTION = {
  $project: {
    _id: 1,
    rapport: 1,
    rapportName: 1,
    rapportStatus: 1,
    rapportExtensions: 1,
    prestataire: 1,
    adherent: 1,
    prestataireUsername: 1,
    adherentUsername: 1,
    typeDeDiag: 1,
    exercice: 1,
    dateVisite: 1,
    nomPrestataire: 1,
    bailleur: 1,
    designation: 1,
    adresse: 1,
    suiteAdresse: 1,
    ville: 1,
    cp: 1,
    numInstallation: 1,
    residency: 1,
    localisation: 1,
    reservesContrat: 1,
    reservesProprietaire: 1,
    nbContrat: 1,
    nbContratLevees: 1,
    nbProprietaire: 1,
    nbDevisEmis: 1,
    montantHTTotal: 1,
    progression: 1,
    createdAt: 1,
    updatedAt: 1,
  },
};

function buildLinesStages(statuses) {
  const stages = [
    {
      $project: {
        parent: {
          _id: "$_id",
          rapport: "$rapport",
          rapportName: "$rapportName",
          rapportStatus: "$rapportStatus",
          rapportExtensions: "$rapportExtensions",
          prestataire: "$prestataire",
          adherent: "$adherent",
          prestataireUsername: "$prestataireUsername",
          adherentUsername: "$adherentUsername",
          residency: "$residency",
          localisation: "$localisation",
          adresse: "$adresse",
          suiteAdresse: "$suiteAdresse",
          ville: "$ville",
          cp: "$cp",
          numInstallation: "$numInstallation",
          designation: "$designation",
          exercice: "$exercice",
          typeDeDiag: "$typeDeDiag",
          bailleur: "$bailleur",
          nomPrestataire: "$nomPrestataire",
          dateVisite: "$dateVisite",
          nbContrat: "$nbContrat",
          nbContratLevees: "$nbContratLevees",
          nbProprietaire: "$nbProprietaire",
          nbDevisEmis: "$nbDevisEmis",
          montantHTTotal: "$montantHTTotal",
        },
        lignes: {
          $concatArrays: [
            {
              $map: {
                input: { $ifNull: ["$reservesContrat", []] },
                as: "line",
                in: {
                  type: "contrat",
                  statut: { $cond: [{ $ne: ["$$line.leveeLe", null] }, "levee", "en_attente"] },
                  description: "$$line.description",
                  priorite: "$$line.priorite",
                  echeance: "$$line.echeance",
                  leveeLe: "$$line.leveeLe",
                  commentairePrestataire: "$$line.commentairePrestataire",
                  photo: { $ifNull: ["$$line.photo", []] },
                  mailEnvoye: { $ifNull: ["$$line.mailEnvoye", false] },
                  devisEmisLe: null,
                  numDevis: null,
                  montantHT: null,
                },
              },
            },
            {
              $map: {
                input: { $ifNull: ["$reservesProprietaire", []] },
                as: "line",
                in: {
                  type: "proprietaire",
                  statut: {
                    $cond: [
                      { $ne: ["$$line.devisEmisLe", null] },
                      "devis_emis",
                      "devis_en_attente",
                    ],
                  },
                  description: "$$line.description",
                  devisEmisLe: "$$line.devisEmisLe",
                  numDevis: "$$line.numDevis",
                  montantHT: "$$line.montantHT",
                  photo: { $ifNull: ["$$line.photo", []] },
                  mailEnvoye: { $ifNull: ["$$line.mailEnvoye", false] },
                  priorite: null,
                  echeance: null,
                  leveeLe: null,
                  commentairePrestataire: null,
                },
              },
            },
          ],
        },
      },
    },
    { $unwind: "$lignes" },
    { $replaceRoot: { newRoot: { $mergeObjects: ["$lignes", { parent: "$parent" }] } } },
  ];

  const validStatuses = statuses.filter(
    (status) => CONTRAT_STATUSES[status] || PROPRIETAIRE_STATUSES[status],
  );
  if (validStatuses.length > 0) {
    stages.push({ $match: { statut: { $in: validStatuses } } });
  }

  return stages;
}

/**
 * Agrège les visites par appareil (n° d'installation). Les champs descriptifs
 * (adresse, résidence, comptes…) sont pris sur la visite la plus récente.
 *
 * @returns {object[]}
 */
function buildAppareilsStages() {
  return [
    { $sort: { dateVisite: -1, _id: -1 } },
    {
      $group: {
        _id: { $ifNull: ["$numInstallation", "(sans n° appareil)"] },
        numInstallation: { $first: "$numInstallation" },
        residence: { $first: "$residency" },
        localisation: { $first: "$localisation" },
        adresse: { $first: "$adresse" },
        suiteAdresse: { $first: "$suiteAdresse" },
        ville: { $first: "$ville" },
        cp: { $first: "$cp" },
        adherentUsername: { $first: "$adherentUsername" },
        prestataireUsername: { $first: "$prestataireUsername" },
        typeDeDiag: { $first: "$typeDeDiag" },
        exercice: { $first: "$exercice" },
        visites: { $sum: 1 },
        nbContrat: { $sum: "$nbContrat" },
        nbContratLevees: { $sum: "$nbContratLevees" },
        nbProprietaire: { $sum: "$nbProprietaire" },
        nbDevisEmis: { $sum: "$nbDevisEmis" },
        montantHTTotal: { $sum: "$montantHTTotal" },
        derniereVisite: { $max: "$dateVisite" },
        rapports: { $addToSet: "$rapport" },
      },
    },
    {
      $addFields: {
        progression: {
          $cond: [
            { $gt: [{ $add: ["$nbContrat", "$nbProprietaire"] }, 0] },
            {
              $divide: [
                { $add: ["$nbContratLevees", "$nbDevisEmis"] },
                { $add: ["$nbContrat", "$nbProprietaire"] },
              ],
            },
            0,
          ],
        },
      },
    },
  ];
}

// En mode « appareils », les champs agrégés sont triables directement.
const APPAREIL_SORT_FIELDS = Object.freeze({
  numInstallation: "numInstallation",
  residence: "residence",
  localisation: "localisation",
  ville: "ville",
  cp: "cp",
  adherent: "adherentUsername",
  prestataire: "prestataireUsername",
  adherentUsername: "adherentUsername",
  prestataireUsername: "prestataireUsername",
  montantHTTotal: "montantHTTotal",
  visites: "visites",
  nbContrat: "nbContrat",
  nbProprietaire: "nbProprietaire",
  progression: "progression",
  montantHT: "montantHTTotal",
  derniereVisite: "derniereVisite",
});

// En mode « lignes » les champs du parent sont regroupés sous `parent`.
const LINES_SORT_FIELDS = Object.freeze({
  dateVisite: "parent.dateVisite",
  residence: "parent.residency",
  localisation: "parent.localisation",
  ville: "parent.ville",
  cp: "parent.cp",
  exercice: "parent.exercice",
  typeDeDiag: "parent.typeDeDiag",
  prestataire: "parent.prestataireUsername",
  adherent: "parent.adherentUsername",
  description: "description",
  priorite: "priorite",
  echeance: "echeance",
});

function resolveSortStage(sort, sortDirection, { forLines = false, forAppareils = false } = {}) {
  const fields = forLines ? LINES_SORT_FIELDS : forAppareils ? APPAREIL_SORT_FIELDS : SORT_FIELDS;
  const fallback = forLines
    ? LINES_SORT_FIELDS.dateVisite
    : forAppareils
      ? APPAREIL_SORT_FIELDS.derniereVisite
      : SORT_FIELDS[DEFAULT_SORT.key];
  const key = fields[sort] || fallback;
  const direction = parseSortDirection(sortDirection ?? DEFAULT_SORT.direction);

  return { $sort: { [key]: direction, _id: direction } };
}

/**
 * Normalise la vue demandée : `visites` (défaut), `lignes` ou `appareils`.
 *
 * @param {unknown} view
 * @returns {"visites"|"lignes"|"appareils"}
 */
export function normalizeReserveView(view) {
  if (view === "lignes" || view === "appareils") {
    return view;
  }

  return "visites";
}

/**
 * Liste paginée des réserves du périmètre.
 *
 * @param {{scope: object, view?: "visites"|"lignes"|"appareils", filters?: object, search?: string, sort?: string, sortDirection?: string|number, page?: string|number, limit?: string|number}} params
 * @returns {Promise<{data: object[], total: number, page: number, limit: number, totalPages: number}>}
 */
export async function fetchReserves({
  scope,
  view = "visites",
  filters = {},
  search = "",
  sort = DEFAULT_SORT.key,
  sortDirection = DEFAULT_SORT.direction,
  page,
  limit,
}) {
  const normalizedView = normalizeReserveView(view);
  const forLines = normalizedView === "lignes";
  const forAppareils = normalizedView === "appareils";
  const statuses = normalizeArrayValue(filters.statut);
  const basePipeline = buildReserveBasePipeline({ scope, filters, search, forLines });

  const requestedLimit = Math.min(
    MAX_LIMIT,
    Math.max(1, Number.parseInt(limit, 10) || DEFAULT_LIMIT),
  );
  const requestedPage = Math.max(1, Number.parseInt(page, 10) || 1);

  const dataPipeline = forLines
    ? [...basePipeline, ...buildLinesStages(statuses)]
    : forAppareils
      ? [...basePipeline, ...buildAppareilsStages()]
      : basePipeline;
  const countPipeline =
    forLines || forAppareils ? dataPipeline : [...dataPipeline, { $project: { _id: 1 } }];

  const countResult = await ReservesModel.aggregate([...countPipeline, { $count: "total" }]);
  const total = countResult[0]?.total || 0;
  const totalPages = Math.max(1, Math.ceil(total / requestedLimit));
  const safePage = Math.min(requestedPage, totalPages);
  const skip = (safePage - 1) * requestedLimit;

  const rows = await ReservesModel.aggregate([
    ...dataPipeline,
    resolveSortStage(sort, sortDirection, { forLines, forAppareils }),
    { $skip: skip },
    { $limit: requestedLimit },
    ...(forLines || forAppareils ? [] : [VISITES_PROJECTION]),
  ]);

  return { data: rows, total, page: safePage, limit: requestedLimit, totalPages };
}

function cleanAndSortValues(values = []) {
  return [
    ...new Set(
      values
        .flat()
        .map((value) => (typeof value === "string" ? value.trim() : value))
        .filter((value) => value !== null && value !== undefined && value !== ""),
    ),
  ]
    .sort((left, right) => String(left).localeCompare(String(right), "fr", { sensitivity: "base" }))
    .slice(0, MAX_FACET_VALUES);
}

/**
 * Valeurs distinctes des filtres, restreintes au périmètre du lecteur.
 *
 * @param {{scope: object}} params
 * @returns {Promise<{residence: string[], localisation: string[], ville: string[], cp: string[], exercice: string[], typeDeDiag: string[], prestataire: string[], adherent: string[], statut: string[]}>}
 */
export async function fetchReserveFacets({ scope }) {
  const [facets = {}] = await ReservesModel.aggregate([
    { $match: scope },
    {
      $addFields: {
        rapportObjectId: {
          $convert: { input: "$rapport", to: "objectId", onError: null, onNull: null },
        },
      },
    },
    {
      $lookup: {
        from: RAPPORTS_COLLECTION,
        localField: "rapportObjectId",
        foreignField: "_id",
        as: "rapportData",
      },
    },
    { $unwind: { path: "$rapportData", preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: USER_COLLECTION,
        localField: "prestataire",
        foreignField: "_id",
        as: "prestataireData",
      },
    },
    {
      $lookup: {
        from: USER_COLLECTION,
        localField: "adherent",
        foreignField: "_id",
        as: "adherentData",
      },
    },
    {
      $group: {
        _id: null,
        residence: { $addToSet: "$rapportData.residency" },
        localisation: { $addToSet: "$rapportData.localisation" },
        ville: { $addToSet: "$ville" },
        cp: { $addToSet: "$cp" },
        exercice: { $addToSet: "$exercice" },
        typeDeDiag: { $addToSet: "$typeDeDiag" },
        prestataire: { $addToSet: { $arrayElemAt: ["$prestataireData.username", 0] } },
        adherent: { $addToSet: { $arrayElemAt: ["$adherentData.username", 0] } },
      },
    },
  ]);

  return {
    residence: cleanAndSortValues(facets.residence || []),
    localisation: cleanAndSortValues(facets.localisation || []),
    ville: cleanAndSortValues(facets.ville || []),
    cp: cleanAndSortValues(facets.cp || []),
    exercice: cleanAndSortValues(facets.exercice || []),
    typeDeDiag: cleanAndSortValues(facets.typeDeDiag || []),
    prestataire: cleanAndSortValues(facets.prestataire || []),
    adherent: cleanAndSortValues(facets.adherent || []),
    statut: ["levee", "en_attente", "devis_emis", "devis_en_attente"],
  };
}

/**
 * Indicateurs globaux et par résidence, pour les cartes et la comparaison.
 *
 * @param {{scope: object, filters?: object, search?: string}} params
 * @returns {Promise<{global: object, parResidence: object[]}>}
 */
export async function fetchReserveSummary({ scope, filters = {}, search = "" }) {
  const basePipeline = buildReserveBasePipeline({ scope, filters, search });

  const [result = {}] = await ReservesModel.aggregate([
    ...basePipeline,
    {
      $facet: {
        global: [
          {
            $group: {
              _id: null,
              visites: { $sum: 1 },
              residences: { $addToSet: "$residency" },
              prestataires: { $addToSet: "$prestataireUsername" },
              adherents: { $addToSet: "$adherentUsername" },
              contrat: { $sum: "$nbContrat" },
              contratLevees: { $sum: "$nbContratLevees" },
              proprietaire: { $sum: "$nbProprietaire" },
              devisEmis: { $sum: "$nbDevisEmis" },
              montantHT: { $sum: "$montantHTTotal" },
            },
          },
        ],
        parResidence: [
          {
            $group: {
              _id: { $ifNull: ["$residency", "(sans résidence)"] },
              visites: { $sum: 1 },
              contrat: { $sum: "$nbContrat" },
              contratLevees: { $sum: "$nbContratLevees" },
              proprietaire: { $sum: "$nbProprietaire" },
              devisEmis: { $sum: "$nbDevisEmis" },
              montantHT: { $sum: "$montantHTTotal" },
              derniereVisite: { $max: "$dateVisite" },
            },
          },
          { $sort: { visites: -1, _id: 1 } },
          { $limit: SUMMARY_RESIDENCE_LIMIT },
        ],
      },
    },
  ]);

  const globalRaw = result.global?.[0] || {};

  return {
    global: {
      visites: globalRaw.visites || 0,
      residences: (globalRaw.residences || []).filter(Boolean).length,
      prestataires: (globalRaw.prestataires || []).filter(Boolean).length,
      adherents: (globalRaw.adherents || []).filter(Boolean).length,
      contrat: globalRaw.contrat || 0,
      contratLevees: globalRaw.contratLevees || 0,
      proprietaire: globalRaw.proprietaire || 0,
      devisEmis: globalRaw.devisEmis || 0,
      montantHT: Number((globalRaw.montantHT || 0).toFixed(2)),
    },
    parResidence: (result.parResidence || []).map((entry) => ({
      residence: entry._id,
      visites: entry.visites || 0,
      contrat: entry.contrat || 0,
      contratLevees: entry.contratLevees || 0,
      proprietaire: entry.proprietaire || 0,
      devisEmis: entry.devisEmis || 0,
      montantHT: Number((entry.montantHT || 0).toFixed(2)),
      derniereVisite: entry.derniereVisite || null,
    })),
  };
}

/**
 * Toutes les visites d'un même appareil (n° d'installation), avec leurs
 * réserves contrat et propriétaire, pour la modale de détail.
 *
 * @param {{scope: object, numInstallation?: string|null, filters?: object}} params
 * @returns {Promise<{visits: object[], total: number, truncated: boolean}>}
 */
export async function fetchAppareilReserves({ scope, numInstallation = null, filters = {} }) {
  const match = { numInstallation: numInstallation ?? null };
  const basePipeline = buildReserveBasePipeline({ scope, filters });

  const countResult = await ReservesModel.aggregate([
    ...basePipeline,
    { $match: match },
    { $count: "total" },
  ]);
  const total = countResult[0]?.total || 0;

  const rows = await ReservesModel.aggregate([
    ...basePipeline,
    { $match: match },
    { $sort: { dateVisite: -1, _id: -1 } },
    { $limit: MAX_APPAREIL_VISITS },
    VISITES_PROJECTION,
  ]);

  return { visits: rows, total, truncated: total > MAX_APPAREIL_VISITS };
}
