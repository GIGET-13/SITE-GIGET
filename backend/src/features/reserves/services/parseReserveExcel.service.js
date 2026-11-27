import XLSX from "xlsx";
import { parseDate } from "#shared/utils/dates.utils";

/** Colonnes dont une valeur numérique est un numéro de série de date Excel. */
const DATE_COLUMN_PATTERN = /date|ech[eé]ance|échéance|devis\s*[eé]mis|lev[ée]e\s*le/i;

/** Nombre de lignes examinées en tête de feuille pour localiser la ligne d'en-tête. */
const HEADER_SEARCH_ROWS = 25;

/**
 * Colonnes de périmètre, en index 0-based : **F = 5** (résidence) et
 * **K = 10** (localisation). Une ligne de réserve n'est conservée que si la
 * valeur de F vaut la `residency` du rapport **et** celle de K vaut sa
 * `localisation` : le classeur peut en effet contenir plusieurs résidences ou
 * localisations, et seules celles du rapport doivent être traitées.
 */
const RESIDENCY_COLUMN_INDEX = 5; // colonne F
const LOCALISATION_COLUMN_INDEX = 10; // colonne K

/** En-têtes « réserves » acceptés (comparaison insensible casse/accents/espaces). */
const CONTRAT_COLUMN_LABELS = [
  "Dû au titre du contrat",
  "Du au titre du contrat",
  "Reserves contrat",
  "Réserves contrat",
];

const PROPRIETAIRE_COLUMN_LABELS = [
  "travaux à la charge du propriétaire",
  "Travaux a la charge du proprietaire",
  "travaux a la charge du proprietaire",
  "Reserves proprietaire",
  "Réserves propriétaire",
];

/** Colonnes de base du classeur AA SITE, avec leurs variantes tolérées. */
const BASE_COLUMN_LABELS = {
  typeDeDiag: ["Type de DIAG", "Type de diag", "Type DIAG"],
  exercice: ["Exercice"],
  dateVisite: ["date visite", "Date visite"],
  nomPrestataire: ["Nom prestataire", "Nom du prestataire"],
  bailleur: ["bailleur", "Bailleur"],
  designation: ["Désignation", "Designation"],
  adresse: ["Adresse"],
  suiteAdresse: ["Suite adresse"],
  ville: ["Ville"],
  cp: ["C.P.", "CP", "Code postal"],
  numInstallation: ["N° installation", "N installation", "Numero installation"],
  idRapport: ["idrapport", "id rapport"],
  idOnglets: ["idonglets", "id onglets"],
  idLigneRapp: ["idlignerapp", "id ligne rapp"],
};

/**
 * Normalise un en-tête pour une comparaison tolérante : minuscules, sans
 * accents, sans apostrophes, espaces multiples réduits.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeHeaderLabel(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[\u2018\u2019']/g, " ")
    .replace(/[\s\u00a0]+/g, " ")
    .trim()
    .toLowerCase();
}

function matchesAnyLabel(headerValue, labels) {
  const normalized = normalizeHeaderLabel(headerValue);
  return labels.some((label) => normalizeHeaderLabel(label) === normalized);
}

function isDateColumn(columnTitle) {
  return DATE_COLUMN_PATTERN.test(String(columnTitle || ""));
}

function serializeCellValue(cell, columnTitle) {
  if (!cell) {
    return null;
  }

  let cellValue = cell.v;

  if (typeof cellValue === "string") {
    cellValue = cellValue.replace(/[\r\n]+/g, " ").trim();
  }

  // Les colonnes de date ne portent pas toutes le mot « date » : dans les
  // classeurs AA SITE, `Echeance`, `Devis émis le` et `réserve levée le`
  // contiennent des numéros de série Excel qu'il faut convertir.
  if (cell.t === "n" && isDateColumn(columnTitle)) {
    const jsDate = XLSX.SSF.parse_date_code(cell.v);
    if (jsDate) {
      const pad = (n) => String(n).padStart(2, "0");
      cellValue = `${pad(jsDate.d)}/${pad(jsDate.m)}/${jsDate.y}`;
    }
  }

  return cellValue ?? null;
}

/**
 * Lit les colonnes d'une feuille à partir de la ligne d'en-tête détectée.
 *
 * Lit également, pour chaque ligne de données, les colonnes de périmètre F
 * (résidence) et K (localisation) : elles permettent de filtrer les lignes du
 * classeur qui ne concernent pas le rapport courant.
 *
 * @param {import("xlsx").WorkSheet} worksheet
 * @param {number} headerRowIndex
 * @param {{s: {c: number, r: number}, e: {c: number, r: number}}} range
 * @returns {{columns: Record<string, Record<number, unknown>>, scopeByRowIndex: Record<number, {excelResidency: unknown, excelLocalisation: unknown}>, scopeHeaders: {residency: object|null, localisation: object|null}}}
 */
function buildColumns(worksheet, headerRowIndex, range) {
  const columns = {};

  for (let C = range.s.c; C <= range.e.c; ++C) {
    const headerAddress = XLSX.utils.encode_cell({ r: headerRowIndex, c: C });
    const headerCell = worksheet[headerAddress];

    if (
      !headerCell ||
      headerCell.v === undefined ||
      headerCell.v === null ||
      String(headerCell.v).trim() === ""
    ) {
      continue;
    }

    const columnTitle = String(headerCell.v).trim();

    // Deux en-têtes identiques ne doivent pas s'écraser : on conserve la
    // première occurrence, comme le faisait l'implémentation historique.
    if (columnTitle in columns) {
      continue;
    }

    const columnValues = {};

    for (let R = headerRowIndex + 1; R <= range.e.r; ++R) {
      const cellAddress = XLSX.utils.encode_cell({ r: R, c: C });
      columnValues[R - (headerRowIndex + 1)] = serializeCellValue(
        worksheet[cellAddress],
        columnTitle,
      );
    }

    columns[columnTitle] = columnValues;
  }

  // Valeurs de périmètre (colonnes F et K) indexées comme les colonnes de
  // réserves : même index relatif par rapport à la ligne d'en-tête.
  const scopeByRowIndex = {};

  const readScopeCell = (rowIndex, columnIndex) =>
    serializeCellValue(worksheet[XLSX.utils.encode_cell({ r: rowIndex, c: columnIndex })], "");

  const readHeader = (columnIndex) => {
    const cell = worksheet[XLSX.utils.encode_cell({ r: headerRowIndex, c: columnIndex })];
    return cell && cell.v !== undefined && cell.v !== null ? String(cell.v).trim() : null;
  };

  for (let R = headerRowIndex + 1; R <= range.e.r; ++R) {
    scopeByRowIndex[R - (headerRowIndex + 1)] = {
      excelResidency: readScopeCell(R, RESIDENCY_COLUMN_INDEX),
      excelLocalisation: readScopeCell(R, LOCALISATION_COLUMN_INDEX),
    };
  }

  return {
    columns,
    scopeByRowIndex,
    scopeHeaders: {
      residency: { index: RESIDENCY_COLUMN_INDEX, header: readHeader(RESIDENCY_COLUMN_INDEX) },
      localisation: {
        index: LOCALISATION_COLUMN_INDEX,
        header: readHeader(LOCALISATION_COLUMN_INDEX),
      },
    },
  };
}

/**
 * Repère la ligne d'en-tête d'une feuille : celle qui contient le plus de
 * colonnes réserves reconnues (au moins une colonne « contrat » ou
 * « propriétaire »).
 *
 * @returns {number|null}
 */
export function findHeaderRow(worksheet, range) {
  const lastCandidate = Math.min(range.s.r + HEADER_SEARCH_ROWS, range.e.r);
  let best = null;

  for (let R = range.s.r; R <= lastCandidate; ++R) {
    let score = 0;
    let hasReserveColumn = false;

    for (let C = range.s.c; C <= range.e.c; ++C) {
      const cell = worksheet[XLSX.utils.encode_cell({ r: R, c: C })];
      if (!cell || cell.v === undefined || cell.v === null) {
        continue;
      }

      if (matchesAnyLabel(cell.v, CONTRAT_COLUMN_LABELS)) {
        hasReserveColumn = true;
        score += 3;
        continue;
      }

      if (matchesAnyLabel(cell.v, PROPRIETAIRE_COLUMN_LABELS)) {
        hasReserveColumn = true;
        score += 3;
        continue;
      }

      for (const labels of Object.values(BASE_COLUMN_LABELS)) {
        if (matchesAnyLabel(cell.v, labels)) {
          score += 1;
          break;
        }
      }
    }

    if (hasReserveColumn && (best === null || score > best.score)) {
      best = { index: R, score };
    }
  }

  return best ? best.index : null;
}

/**
 * Lit un classeur AA SITE et en extrait les colonnes de la feuille utile.
 *
 * Tolérant : cherche la ligne d'en-tête (elle n'est pas toujours la première),
 * parcourt tous les onglets, ignore les feuilles vides et retente une lecture
 * « chaîne » pour les .xls qui sont en réalité du XML/HTML.
 *
 * @param {Buffer|Uint8Array|string} buffer
 * @returns {{columns: Record<string, Record<number, unknown>>, sheetName: string|null, headerRowIndex: number|null, alternatives: string[]}}
 */
export function extractExcelContent(buffer) {
  let workbook;

  try {
    workbook = XLSX.read(buffer, { type: "buffer" });
  } catch (bufferError) {
    try {
      const asBinary = Buffer.isBuffer(buffer) ? buffer.toString("binary") : String(buffer);
      workbook = XLSX.read(asBinary, { type: "binary" });
    } catch {
      throw new Error(
        `Erreur lors de l'extraction du fichier Excel : ${bufferError.message}`,
      );
    }
  }

  const alternatives = [];

  for (const sheetName of workbook.SheetNames || []) {
    const worksheet = workbook.Sheets?.[sheetName];

    if (!worksheet || !worksheet["!ref"]) {
      alternatives.push(`${sheetName} (feuille vide)`);
      continue;
    }

    let range;
    try {
      range = XLSX.utils.decode_range(worksheet["!ref"]);
    } catch {
      alternatives.push(`${sheetName} (plage illisible)`);
      continue;
    }

    const headerRowIndex = findHeaderRow(worksheet, range);
    if (headerRowIndex === null) {
      alternatives.push(`${sheetName} (colonnes de réserves absentes)`);
      continue;
    }

    return {
      ...buildColumns(worksheet, headerRowIndex, range),
      sheetName,
      headerRowIndex,
      alternatives,
      reserveColumnsFound: true,
    };
  }

  // Aucun onglet exploitable : on renvoie les colonnes de la première feuille
  // lisible pour que les appelants puissent produire un diagnostic utile.
  const fallbackSheetName = (workbook.SheetNames || []).find(
    (sheetName) => workbook.Sheets?.[sheetName]?.["!ref"],
  );

  if (fallbackSheetName) {
    const worksheet = workbook.Sheets[fallbackSheetName];
    const range = XLSX.utils.decode_range(worksheet["!ref"]);
    return {
      ...buildColumns(worksheet, range.s.r, range),
      sheetName: fallbackSheetName,
      headerRowIndex: range.s.r,
      alternatives,
      reserveColumnsFound: false,
    };
  }

  return {
    columns: {},
    scopeByRowIndex: {},
    scopeHeaders: { residency: null, localisation: null },
    sheetName: null,
    headerRowIndex: null,
    alternatives,
    reserveColumnsFound: false,
  };
}

/**
 * Construit un lecteur tolérant de colonnes : `get(aliases)` renvoie la
 * première colonne dont l'en-tête correspond à l'un des libellés fournis.
 *
 * @param {Record<string, Record<number, unknown>>} columns
 * @returns {(labels: string[]) => Record<number, unknown>}
 */
function buildColumnReader(columns = {}) {
  const entries = Object.entries(columns || {});

  return (labels = []) => {
    for (const label of labels) {
      const normalizedLabel = normalizeHeaderLabel(label);
      const found = entries.find(
        ([title]) => normalizeHeaderLabel(title) === normalizedLabel,
      );
      if (found) {
        return found[1];
      }
    }

    return {};
  };
}

function firstValue(columnValues = {}) {
  for (const key of Object.keys(columnValues)) {
    const value = columnValues[key];
    if (value !== null && value !== undefined && value !== "") {
      return value;
    }
  }

  return null;
}

export function extractBaseData(columns) {
  const get = buildColumnReader(columns);
  const getFirst = (labels) => firstValue(get(labels));

  return {
    typeDeDiag: getFirst(BASE_COLUMN_LABELS.typeDeDiag),
    exercice: getFirst(BASE_COLUMN_LABELS.exercice),
    dateVisite: parseDate(getFirst(BASE_COLUMN_LABELS.dateVisite)),
    nomPrestataire: getFirst(BASE_COLUMN_LABELS.nomPrestataire),
    bailleur: getFirst(BASE_COLUMN_LABELS.bailleur),
    designation: getFirst(BASE_COLUMN_LABELS.designation),
    adresse: getFirst(BASE_COLUMN_LABELS.adresse) || "",
    suiteAdresse: getFirst(BASE_COLUMN_LABELS.suiteAdresse) || "",
    ville: getFirst(BASE_COLUMN_LABELS.ville) || "",
    cp: getFirst(BASE_COLUMN_LABELS.cp) || "",
    numInstallation: getFirst(BASE_COLUMN_LABELS.numInstallation),
    idRapport: Number.parseInt(getFirst(BASE_COLUMN_LABELS.idRapport)) || undefined,
    idOnglets: Number.parseInt(getFirst(BASE_COLUMN_LABELS.idOnglets)) || undefined,
    idLigneRapp: Number.parseInt(getFirst(BASE_COLUMN_LABELS.idLigneRapp)) || undefined,
  };
}

export function extractReservesContrat(columns, scopeByRowIndex = {}) {
  const get = buildColumnReader(columns);
  const list = [];
  const col = get(CONTRAT_COLUMN_LABELS);
  const priorite = get(["Priorité", "Priorite"]);
  const echeance = get(["Echeance", "Échéance"]);
  const leveeLe = get(["réserve levée le", "reserve levee le", "Levée le", "Levee le"]);

  for (const i in col) {
    if (!col[i]) {
      continue;
    }

    list.push({
      description: col[i],
      // Périmètre de la ligne : colonne F (résidence) et colonne K (localisation).
      excelResidency: scopeByRowIndex?.[i]?.excelResidency ?? null,
      excelLocalisation: scopeByRowIndex?.[i]?.excelLocalisation ?? null,
      priorite: priorite?.[i] || "",
      echeance: parseDate(echeance?.[i]),
      leveeLe: parseDate(leveeLe?.[i]),
      commentairePrestataire: "",
      nbJoursLevee: 0,
      leveeDansDelais: false,
      horsDelais: false,
      nonLeveeEncoreDansDelais: true,
      nonLeveeHorsDelais: false,
      nbJoursRetard: 0,
      photo: [],
      mailEnvoye: false,
    });
  }

  return list;
}

export function extractReservesProprietaire(columns, scopeByRowIndex = {}) {
  const get = buildColumnReader(columns);
  const list = [];
  const col = get(PROPRIETAIRE_COLUMN_LABELS);
  const devisEmisLe = get(["Devis émis le", "Devis emis le"]);
  const numDevis = get(["N° de devis", "N de devis", "Numero de devis"]);
  const montantHT = get(["montant HT", "Montant HT"]);

  for (const i in col) {
    if (!col[i]) {
      continue;
    }

    list.push({
      description: col[i],
      // Périmètre de la ligne : colonne F (résidence) et colonne K (localisation).
      excelResidency: scopeByRowIndex?.[i]?.excelResidency ?? null,
      excelLocalisation: scopeByRowIndex?.[i]?.excelLocalisation ?? null,
      devisEmisLe: parseDate(devisEmisLe?.[i]),
      numDevis: numDevis?.[i] || "",
      montantHT: Number.parseFloat(montantHT?.[i]) || 0,
      photo: [],
      mailEnvoye: false,
    });
  }

  return list;
}

export async function processReserveExcel(columns, rapport, ReservesModel, scopeByRowIndex = {}) {
  let reserve = await ReservesModel.findOne({ rapport: rapport._id });

  const baseData = extractBaseData(columns);
  const reservesContrat = extractReservesContrat(columns, scopeByRowIndex);
  const reservesProprietaire = extractReservesProprietaire(columns, scopeByRowIndex);

  const payload = {
    rapport: rapport._id,
    prestataire: rapport.prestataire,
    adherent: rapport.to,
    ...baseData,
    reservesContrat,
    reservesProprietaire,
  };

  if (reserve) {
    Object.assign(reserve, payload);
    await reserve.save();
  } else {
    reserve = await ReservesModel.create(payload);
  }

  return reserve;
}
