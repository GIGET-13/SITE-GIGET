import fs from "node:fs";
import path from "node:path";
import { RapportsModel } from "#shared/models/rapport.model";
import {
  getAaSiteSourceDir,
  resolveStoredRapportDirectory,
} from "#shared/services/rapportPaths.service";
import { ReservesModel } from "../models/reserve.model.js";
import {
  extractBaseData,
  extractExcelContent,
  extractReservesContrat,
  extractReservesProprietaire,
} from "./parseReserveExcel.service.js";
import {
  buildReserveUserIndex,
  resolveRapportReserveUsers,
} from "./reserveUserResolver.service.js";

const EXTENSION_CANDIDATES = ["xlsx", "xlsm", "xls", "xlsb"];
const STORED_FOLDERS = [
  "documents/valides",
  "documents/attente-traitement",
  "documents/attente-modifications",
];

const CONTRAT_SOURCE_FIELDS = ["priorite", "echeance"];
const PROPRIETAIRE_SOURCE_FIELDS = ["devisEmisLe", "numDevis", "montantHT"];

function isEmptyValue(value) {
  return value === undefined || value === null || value === "" || value === 0;
}

/**
 * Localise le classeur Excel d'un rapport : dossier courant du rapport, puis les
 * trois dossiers connus (le fichier change de dossier au fil des statuts), puis
 * le dossier source AA SITE.
 *
 * @param {{name?: string, filepath?: string}} rapport
 * @returns {string|null} Chemin absolu du premier fichier existant.
 */
export function resolveRapportExcelPath(rapport) {
  if (!rapport?.name) {
    return null;
  }

  const directories = [];
  const pushDirectory = (resolverArg) => {
    try {
      const directory =
        typeof resolverArg === "string" ? resolverArg : resolveStoredRapportDirectory(resolverArg);
      if (directory && !directories.includes(directory)) {
        directories.push(directory);
      }
    } catch {
      // Dossier non résolvable : on ignore ce candidat.
    }
  };

  if (rapport.filepath) {
    pushDirectory(rapport.filepath);
  }
  for (const folder of STORED_FOLDERS) {
    pushDirectory(folder);
  }
  pushDirectory(getAaSiteSourceDir());

  for (const directory of directories) {
    for (const extension of EXTENSION_CANDIDATES) {
      const candidate = path.join(directory, `${rapport.name}.${extension}`);
      try {
        if (fs.existsSync(candidate)) {
          return candidate;
        }
      } catch {
        // Chemin réseau indisponible : on passe au candidat suivant.
      }
    }
  }

  return null;
}

/**
 * Fusionne les lignes extraites du fichier avec celles déjà enregistrées.
 *
 * Règles : une ligne déjà connue (même description normalisée) n'est jamais
 * supprimée ; ses champs saisis par un utilisateur (date de levée, commentaire,
 * photos, devis, montant, suivi d'envoi) ne sont **jamais** écrasés ; seuls les
 * champs « source » encore vides sont complétés depuis l'Excel.
 *
 * @param {object[]} existingLines
 * @param {object[]} incomingLines
 * @param {string[]} sourceFields
 * @returns {object[]}
 */
/**
 * Convertit une ligne (document Mongoose ou objet simple) en objet plat.
 *
 * ⚠️ Le spread d'un sous-document Mongoose (`{...line}`) ne copie **pas** les
 * champs du schéma (ils sont portés par le prototype) : la fusion ne
 * reconnaissait alors plus les descriptions et dupliquait chaque ligne.
 *
 * @param {object} line
 * @returns {object}
 */
function toPlainLine(line) {
  if (!line) {
    return {};
  }

  if (typeof line.toObject === "function") {
    return line.toObject();
  }

  return { ...line };
}

/**
 * Normalise une description de réserve (ou une valeur de périmètre) pour une
 * comparaison insensible à la casse, aux accents et aux espaces.
 *
 * @param {unknown} value
 * @returns {string}
 */
function normalizeDescription(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/** Même normalisation pour les valeurs de périmètre (colonnes F et K). */
const normalizeScopeValue = normalizeDescription;

/**
 * Filtre les lignes extraites selon le périmètre du rapport : la colonne F du
 * classeur (résidence) doit valoir la `residency` du rapport et la colonne K
 * (localisation) sa `localisation`. Un classeur peut en effet contenir
 * plusieurs résidences/localisations ; seules celles du rapport sont traitées.
 *
 * Une dimension sans valeur de référence n'est pas filtrée : faute
 * d'information, on ne supprime rien.
 *
 * @param {object[]} lines
 * @param {{residency?: string|null, localisation?: string|null}} reference
 * @returns {{kept: object[], ignored: object[], filtered: boolean}}
 */
export function filterReserveLinesByScope(lines = [], reference = {}) {
  const residency = normalizeScopeValue(reference.residency);
  const localisation = normalizeScopeValue(reference.localisation);

  if (!residency && !localisation) {
    return { kept: lines, ignored: [], filtered: false };
  }

  const kept = [];
  const ignored = [];

  for (const line of lines) {
    const lineResidency = normalizeScopeValue(line.excelResidency);
    const lineLocalisation = normalizeScopeValue(line.excelLocalisation);
    const residencyOk = !residency || lineResidency === residency;
    const localisationOk = !localisation || lineLocalisation === localisation;

    if (residencyOk && localisationOk) {
      kept.push(line);
    } else {
      ignored.push(line);
    }
  }

  return { kept, ignored, filtered: true };
}

/**
 * Retire d'un ensemble fusionné les lignes identifiées comme hors périmètre
 * (y compris des lignes enregistrées lors d'un passage antérieur), sans toucher
 * à une description encore présente parmi les lignes conservées : deux lignes
 * peuvent partager un libellé avec des périmètres différents.
 *
 * @param {object[]} mergedLines
 * @param {object[]} ignoredLines
 * @param {object[]} keptLines
 * @returns {object[]}
 */
function stripOutOfScopeLines(mergedLines = [], ignoredLines = [], keptLines = []) {
  if (!ignoredLines || ignoredLines.length === 0) {
    return mergedLines;
  }

  const keptDescriptions = new Set(keptLines.map((line) => normalizeDescription(line.description)));
  const purgeDescriptions = new Set(
    ignoredLines
      .map((line) => normalizeDescription(line.description))
      .filter((description) => description && !keptDescriptions.has(description)),
  );

  if (purgeDescriptions.size === 0) {
    return mergedLines;
  }

  return mergedLines.filter(
    (line) => !purgeDescriptions.has(normalizeDescription(line.description)),
  );
}

function mergeReserveLines(existingLines = [], incomingLines = [], sourceFields = []) {
  const result = existingLines.map((line) => toPlainLine(line));
  const positions = new Map();

  result.forEach((line, position) => {
    positions.set(normalizeDescription(line.description), position);
  });

  for (const incoming of incomingLines) {
    const key = normalizeDescription(incoming.description);

    if (positions.has(key)) {
      const position = positions.get(key);
      const current = result[position];
      for (const field of sourceFields) {
        if (isEmptyValue(current[field]) && !isEmptyValue(incoming[field])) {
          current[field] = incoming[field];
        }
      }
      continue;
    }

    positions.set(key, result.length);
    result.push(toPlainLine(incoming));
  }

  return result;
}

function buildRapportState({
  detected,
  prestataire,
  adherent,
  prestataireValue,
  adherentValue,
  candidates,
  syncStatus,
  message,
}) {
  const state = {
    reserveCheckedAt: new Date(),
    reserveDetected: Boolean(detected.lignes),
    reservePrestataireName: prestataireValue || detected.prestataireName || null,
    reserveAdherentName: adherentValue || detected.adherentName || null,
    reserveLines: detected.lignes,
    reserveSyncStatus: syncStatus,
    reserveSyncMessage: message || "",
  };

  if (syncStatus === "synced") {
    state.reserveSyncedAt = new Date();
  }

  if (!prestataire && candidates?.prestataires?.length) {
    state.reserveSyncMessage =
      `${state.reserveSyncMessage} Candidats prestataire : ${candidates.prestataires.join(", ")}.`.trim();
  }

  if (!adherent && candidates?.adherents?.length) {
    state.reserveSyncMessage =
      `${state.reserveSyncMessage} Candidats adhérent : ${candidates.adherents.join(", ")}.`.trim();
  }

  return state;
}

/**
 * Persiste l'état de détection/synchronisation des réserves sur le rapport.
 *
 * @param {string|object} rapportId
 * @param {object} state
 * @returns {Promise<void>}
 */
async function updateRapportReserveState(rapportId, state) {
  await RapportsModel.updateOne({ _id: rapportId }, { $set: state });
}

/**
 * Lit le classeur d'un rapport et en extrait les réserves, sans rien écrire.
 * Utilisé par l'aperçu de la modale de validation.
 *
 * @param {{name?: string, filepath?: string}} rapport
 * @returns {{excelPath: string|null, baseData: object|null, reservesContrat: object[], reservesProprietaire: object[], error: string|null}}
 */
export function readRapportReserves(rapport) {
  const excelPath = resolveRapportExcelPath(rapport);

  if (!excelPath) {
    return {
      excelPath: null,
      sheetName: null,
      headerRowIndex: null,
      alternatives: [],
      reserveColumnsFound: null,
      scopeHeaders: { residency: null, localisation: null },
      scope: {
        residency: rapport?.residency ?? null,
        localisation: rapport?.localisation ?? null,
        filtered: false,
      },
      baseData: null,
      reservesContrat: [],
      reservesProprietaire: [],
      ignoredReservesContrat: [],
      ignoredReservesProprietaire: [],
      error: "Fichier Excel (.xlsx) introuvable sur le disque",
    };
  }

  try {
    const {
      columns,
      scopeByRowIndex,
      scopeHeaders,
      sheetName,
      headerRowIndex,
      alternatives,
      reserveColumnsFound,
    } = extractExcelContent(fs.readFileSync(excelPath));

    // Périmètre du rapport : colonne F ↔ `residency`, colonne K ↔ `localisation`.
    const reference = {
      residency: rapport?.residency ?? null,
      localisation: rapport?.localisation ?? null,
    };
    const contrat = filterReserveLinesByScope(
      extractReservesContrat(columns, scopeByRowIndex),
      reference,
    );
    const proprietaire = filterReserveLinesByScope(
      extractReservesProprietaire(columns, scopeByRowIndex),
      reference,
    );

    return {
      excelPath,
      sheetName,
      headerRowIndex,
      alternatives,
      reserveColumnsFound,
      scopeHeaders,
      scope: { ...reference, filtered: contrat.filtered || proprietaire.filtered },
      baseData: extractBaseData(columns),
      reservesContrat: contrat.kept,
      reservesProprietaire: proprietaire.kept,
      ignoredReservesContrat: contrat.ignored,
      ignoredReservesProprietaire: proprietaire.ignored,
      error: null,
    };
  } catch (error) {
    return {
      excelPath,
      sheetName: null,
      headerRowIndex: null,
      alternatives: [],
      reserveColumnsFound: null,
      scopeHeaders: { residency: null, localisation: null },
      scope: {
        residency: rapport?.residency ?? null,
        localisation: rapport?.localisation ?? null,
        filtered: false,
      },
      baseData: null,
      reservesContrat: [],
      reservesProprietaire: [],
      ignoredReservesContrat: [],
      ignoredReservesProprietaire: [],
      error: `Lecture du fichier Excel impossible : ${error.message}`,
    };
  }
}

/**
 * Pré-remplit (ou met à jour) les réserves d'un rapport.
 *
 * Appelé par le scan AA SITE (entrée en « rapports en attente »), par
 * l'association manuelle depuis la modale de validation et par l'ETL.
 *
 * @param {object} rapport - Document rapport (lean) portant au minimum `_id`, `name`, `category`, `filepath`, `prestataire`, `to`.
 * @param {{dryRun?: boolean, index?: object, overrides?: object, force?: boolean, reset?: boolean}} [options]
 * @returns {Promise<{status: "created"|"updated"|"skipped"|"error", reasons: string[], detected: object, state: object, reserve?: object|null}>}
 */
export async function extractReserveFromRapport(rapport, options = {}) {
  const { dryRun = false, overrides = {}, force = false, reset = false } = options;
  const index = options.index || (await buildReserveUserIndex());
  const detected = {
    prestataireName: null,
    adherentName: null,
    lignes: 0,
    contrat: 0,
    proprietaire: 0,
    // Lignes écartées parce que hors résidence/localisation du rapport.
    ignored: 0,
  };

  const parsed = readRapportReserves(rapport);

  if (!parsed.excelPath) {
    const state = buildRapportState({
      detected,
      prestataire: null,
      adherent: null,
      syncStatus: "no_file",
      message: parsed.error,
    });

    if (!dryRun) {
      await updateRapportReserveState(rapport._id, state);
    }

    return { status: "skipped", reasons: ["no_file"], detected, state, reserve: null };
  }

  if (parsed.error) {
    const state = buildRapportState({
      detected,
      prestataire: null,
      adherent: null,
      syncStatus: "error",
      message: parsed.error,
    });

    if (!dryRun) {
      await updateRapportReserveState(rapport._id, state);
    }

    return { status: "error", reasons: [parsed.error], detected, state, reserve: null };
  }

  const { baseData, reservesContrat, reservesProprietaire } = parsed;
  detected.contrat = reservesContrat.length;
  detected.proprietaire = reservesProprietaire.length;
  detected.lignes = detected.contrat + detected.proprietaire;
  detected.ignored =
    (parsed.ignoredReservesContrat?.length || 0) +
    (parsed.ignoredReservesProprietaire?.length || 0);
  detected.prestataireName = baseData.nomPrestataire
    ? String(baseData.nomPrestataire).trim()
    : null;
  detected.adherentName = baseData.bailleur ? String(baseData.bailleur).trim() : null;

  if (detected.lignes === 0) {
    // Le message porte le diagnostic de lecture (onglet + ligne d'en-tête) :
    // sans cela, un classeur mal reconnu reste indiscernable d'une absence
    // réelle de réserves dans l'interface.
    const location = parsed.sheetName
      ? `onglet « ${parsed.sheetName} »${
          parsed.headerRowIndex === null ? "" : `, en-tête ligne ${parsed.headerRowIndex + 1}`
        }`
      : "aucun onglet exploitable";
    const alternatives =
      parsed.alternatives?.length > 0
        ? ` Onglets sans colonne de réserve : ${parsed.alternatives.join(", ")}.`
        : "";

    const ignoredText =
      detected.ignored > 0
        ? ` ${detected.ignored} ligne(s) hors résidence/localisation ignorée(s).`
        : "";

    // Deux causes très différentes doivent être distinguables :
    //  - `reserveColumnsFound === false` : le classeur n'expose aucune colonne de
    //    réserve (gabarit sans réserves) — il n'y a rien à extraire ;
    //  - colonnes trouvées mais aucune ligne : classeur réellement sans réserve.
    const reason =
      parsed.reserveColumnsFound === false
        ? "Aucune colonne de réserve reconnue dans le classeur (attendu : « Dû au titre du contrat » et/ou « travaux à la charge du propriétaire »)"
        : "Aucune réserve détectée dans le fichier Excel";

    const state = buildRapportState({
      detected,
      prestataire: null,
      adherent: null,
      syncStatus: "none",
      message: `${reason} (${location}).${alternatives}${ignoredText}`,
    });

    if (!dryRun) {
      await updateRapportReserveState(rapport._id, state);
    }

    return { status: "skipped", reasons: ["empty"], detected, state, reserve: null };
  }

  const resolved = await resolveRapportReserveUsers(rapport, {
    index,
    overrides,
    nomPrestataire: detected.prestataireName,
    bailleur: detected.adherentName,
  });

  if (!resolved.prestataire || !resolved.adherent) {
    const missing = [];
    if (!resolved.prestataire) missing.push("prestataire");
    if (!resolved.adherent) missing.push("adhérent");

    const state = buildRapportState({
      detected,
      prestataire: resolved.prestataire,
      adherent: resolved.adherent,
      prestataireValue: resolved.prestataireValue,
      adherentValue: resolved.adherentValue,
      candidates: resolved.candidates,
      syncStatus: "pending_association",
      message: `Association requise (${missing.join(" et ")}).`,
    });

    // On conserve ce qui a déjà été identifié : le compte résolu n'est pas
    // re-demandé à l'opérateur, seul ce qui manque reste à associer.
    if (resolved.prestataire && !rapport.prestataire) {
      state.prestataire = resolved.prestataire._id;
    }
    if (resolved.adherent && !rapport.to) {
      state.to = resolved.adherent._id;
    }

    if (!dryRun) {
      await updateRapportReserveState(rapport._id, state);
    }

    return {
      status: "skipped",
      reasons: missing.map((entry) => `unresolved_${entry}`),
      detected,
      state,
      reserve: null,
      resolved,
    };
  }

  const existing = await ReservesModel.findOne({ rapport: rapport._id });
  const isNew = !existing || reset;

  if (dryRun) {
    return {
      status: isNew ? "created" : "updated",
      reasons: ["dry_run"],
      detected,
      state: buildRapportState({
        detected,
        prestataire: resolved.prestataire,
        adherent: resolved.adherent,
        prestataireValue: resolved.prestataireValue,
        adherentValue: resolved.adherentValue,
        syncStatus: "synced",
      }),
      reserve: existing || null,
      resolved,
    };
  }

  if (reset && existing) {
    await ReservesModel.deleteOne({ _id: existing._id });
  }

  // La fusion est non destructive, mais les lignes identifiées comme hors
  // périmètre (résidence/localisation) sont retirées — y compris si elles
  // avaient été enregistrées lors d'un passage antérieur au filtrage.
  const payload = {
    rapport: rapport._id,
    prestataire: resolved.prestataire._id,
    adherent: resolved.adherent._id,
    ...baseData,
    reservesContrat: stripOutOfScopeLines(
      mergeReserveLines(
        isNew ? [] : existing.reservesContrat,
        reservesContrat,
        CONTRAT_SOURCE_FIELDS,
      ),
      parsed.ignoredReservesContrat,
      reservesContrat,
    ),
    reservesProprietaire: stripOutOfScopeLines(
      mergeReserveLines(
        isNew ? [] : existing.reservesProprietaire,
        reservesProprietaire,
        PROPRIETAIRE_SOURCE_FIELDS,
      ),
      parsed.ignoredReservesProprietaire,
      reservesProprietaire,
    ),
  };

  const reserve = await ReservesModel.findOneAndUpdate(
    { rapport: rapport._id },
    { $set: payload },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );

  const state = buildRapportState({
    detected,
    prestataire: resolved.prestataire,
    adherent: resolved.adherent,
    prestataireValue: resolved.prestataireValue,
    adherentValue: resolved.adherentValue,
    syncStatus: "synced",
    message: [
      force ? "Resynchronisé depuis le fichier Excel" : null,
      detected.ignored > 0
        ? `${detected.ignored} ligne(s) hors résidence/localisation ignorée(s)`
        : null,
      parsed.scope?.filtered
        ? null
        : "Filtre résidence/localisation inactif (valeur absente sur le rapport)",
    ]
      .filter(Boolean)
      .join(". "),
  });

  if (!rapport.prestataire) {
    state.prestataire = resolved.prestataire._id;
  }

  await updateRapportReserveState(rapport._id, state);

  return {
    status: isNew ? "created" : "updated",
    reasons: [],
    detected,
    state,
    reserve,
    resolved,
  };
}
