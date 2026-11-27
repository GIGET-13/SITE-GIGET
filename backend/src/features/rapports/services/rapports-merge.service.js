import fsp from "node:fs/promises";
import XLSX from "xlsx";
import { filterReserveLinesByScope } from "#features/reserves/services/extractReserveFromRapport.service";
import { findHeaderRow } from "#features/reserves/services/parseReserveExcel.service";

/**
 * Fusion des classeurs Excel des rapports sélectionnés en un classeur unique.
 *
 * Le classeur produit ne contient qu'un seul onglet : la ligne d'en-tête du
 * premier classeur exploitable est recopiée une fois, puis les lignes de
 * données de chaque classeur sont concaténées dans l'ordre de sélection. Le
 * filtrage des lignes reprend la règle de l'extraction des réserves : seules
 * les lignes du périmètre du rapport (colonnes F = résidence et K =
 * localisation, comparées à `residency`/`localisation` du rapport) sont
 * conservées. Les valeurs, types, formules et formats d'affichage des cellules
 * sont recopiés tels quels.
 */

const RESIDENCY_COLUMN_INDEX = 5; // colonne F
const LOCALISATION_COLUMN_INDEX = 10; // colonne K

/** Nom de l'onglet unique du classeur fusionné. */
const MERGED_SHEET_NAME = "Réserves fusionnées";

function encodeCell(rowIndex, columnIndex) {
  return XLSX.utils.encode_cell({ r: rowIndex, c: columnIndex });
}

/**
 * Copie de cellule minimale : valeur, type, format d'affichage et formule.
 * Les styles (couleurs, polices) ne sont pas conservés.
 *
 * @param {import("xlsx").CellObject|undefined} cell
 * @returns {object|null}
 */
function cloneCell(cell) {
  if (!cell) {
    return null;
  }

  const hasFormula = cell.f !== undefined;
  const hasValue = cell.v !== undefined && cell.v !== null;

  if (!hasFormula && !hasValue) {
    return null;
  }

  const copy = {};

  if (hasFormula) {
    copy.f = cell.f;
  }
  if (hasValue) {
    copy.v = cell.v;
  }
  if (cell.t !== undefined) {
    copy.t = cell.t;
  }
  if (cell.z !== undefined) {
    copy.z = cell.z;
  }

  return copy;
}

/**
 * Indique si une ligne de la plage contient au moins une cellule porteuse de
 * contenu (formule ou valeur non vide).
 *
 * @param {import("xlsx").WorkSheet} worksheet
 * @param {number} rowIndex
 * @param {{s: {c: number, r: number}, e: {c: number, r: number}}} range
 * @returns {boolean}
 */
function rowHasContent(worksheet, rowIndex, range) {
  for (let C = range.s.c; C <= range.e.c; ++C) {
    const cell = worksheet[encodeCell(rowIndex, C)];

    if (!cell) {
      continue;
    }

    if (cell.f !== undefined) {
      return true;
    }

    if (cell.v === undefined || cell.v === null) {
      continue;
    }

    if (typeof cell.v === "string" && cell.v.trim() === "") {
      continue;
    }

    return true;
  }

  return false;
}

/**
 * Sélectionne la première feuille exploitable d'un classeur : celle dont une
 * ligne d'en-tête « réserves » est reconnue (même détection que l'extraction
 * des réserves).
 *
 * @param {import("xlsx").WorkBook} workbook
 * @returns {{worksheet: import("xlsx").WorkSheet, range: object, headerRowIndex: number}|null}
 */
function pickReserveSheet(workbook) {
  for (const sheetName of workbook.SheetNames || []) {
    const worksheet = workbook.Sheets?.[sheetName];

    if (!worksheet || !worksheet["!ref"]) {
      continue;
    }

    let range;

    try {
      range = XLSX.utils.decode_range(worksheet["!ref"]);
    } catch {
      continue;
    }

    const headerRowIndex = findHeaderRow(worksheet, range);

    if (headerRowIndex === null) {
      continue;
    }

    return { worksheet, range, headerRowIndex };
  }

  return null;
}

/**
 * Copie les cellules non vides d'une ligne de la plage donnée.
 *
 * @param {import("xlsx").WorkSheet} worksheet
 * @param {number} rowIndex
 * @param {{s: {c: number, r: number}, e: {c: number, r: number}}} range
 * @returns {{column: number, cell: object}[]}
 */
function copyRowCells(worksheet, rowIndex, range) {
  const cells = [];

  for (let C = range.s.c; C <= range.e.c; ++C) {
    const copy = cloneCell(worksheet[encodeCell(rowIndex, C)]);

    if (copy) {
      cells.push({ column: C, cell: copy });
    }
  }

  return cells;
}

/**
 * Lignes de données du périmètre d'un classeur : les lignes de la feuille
 * exploitable situées après l'en-tête, limitées à la résidence et à la
 * localisation du rapport (même règle que l'extraction des réserves : une
 * dimension sans valeur de référence n'est pas filtrée).
 *
 * @param {{worksheet: import("xlsx").WorkSheet, range: object, headerRowIndex: number}} sheet
 * @param {{residency?: string|null, localisation?: string|null}} reference
 * @returns {object[]}
 */
function collectScopedRows(sheet, reference) {
  const { worksheet, range, headerRowIndex } = sheet;
  const wrapped = [];

  for (let R = headerRowIndex + 1; R <= range.e.r; ++R) {
    if (!rowHasContent(worksheet, R, range)) {
      continue;
    }

    wrapped.push({
      cells: copyRowCells(worksheet, R, range),
      excelResidency: worksheet[encodeCell(R, RESIDENCY_COLUMN_INDEX)]?.v,
      excelLocalisation: worksheet[encodeCell(R, LOCALISATION_COLUMN_INDEX)]?.v,
    });
  }

  return filterReserveLinesByScope(wrapped, reference).kept;
}

/**
 * Lecture tolérante d'un classeur : buffer, puis retentative « chaîne binaire »
 * pour les .xls qui sont en réalité du XML/HTML (même tolérance que
 * l'extraction des réserves).
 *
 * @param {Buffer} buffer
 * @returns {import("xlsx").WorkBook}
 */
function readWorkbook(buffer) {
  try {
    return XLSX.read(buffer, { type: "buffer", cellNF: true });
  } catch (bufferError) {
    try {
      return XLSX.read(buffer.toString("binary"), { type: "binary", cellNF: true });
    } catch {
      throw new Error(`Classeur illisible : ${bufferError.message}`);
    }
  }
}

/**
 * Écrit le classeur de sortie à partir de l'en-tête et des lignes collectées.
 *
 * @param {{header: object[], rows: object[][], lastColumn: number}} output
 * @returns {Buffer}
 */
function buildWorkbookBuffer({ header, rows, lastColumn }) {
  const sheet = {};
  let lastRow = 0;

  const writeRow = (rowIndex, cells) => {
    for (const { column, cell } of cells) {
      sheet[encodeCell(rowIndex, column)] = cell;
    }

    if (cells.length > 0) {
      lastRow = rowIndex;
    }
  };

  writeRow(0, header);
  rows.forEach((cells, index) => {
    writeRow(index + 1, cells);
  });

  sheet["!ref"] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: lastRow, c: Math.max(lastColumn, 0) },
  });

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, MERGED_SHEET_NAME);

  return XLSX.write(workbook, { bookType: "xlsx", type: "buffer" });
}

/**
 * Fusionne les classeurs Excel des rapports sélectionnés en un classeur unique
 * (un seul onglet, mêmes colonnes et formats d'affichage).
 *
 * @param {{name?: string, excelPath: string, residency?: string|null, localisation?: string|null}[]} entries
 * @returns {Promise<{buffer: Buffer|null, merged: string[], skipped: {name: string, reason: string}[]}>}
 */
export async function mergeRapportsToXlsx(entries = []) {
  const merged = [];
  const skipped = [];
  const output = { header: [], rows: [], lastColumn: 0 };

  for (const entry of entries) {
    try {
      const buffer = await fsp.readFile(entry.excelPath);
      const sheet = pickReserveSheet(readWorkbook(buffer));

      if (!sheet) {
        skipped.push({ name: entry.name, reason: "structure de réserves non reconnue" });
        continue;
      }

      if (output.header.length === 0) {
        output.header = copyRowCells(sheet.worksheet, sheet.headerRowIndex, sheet.range);
      }

      const scopedRows = collectScopedRows(sheet, {
        residency: entry.residency,
        localisation: entry.localisation,
      });

      for (const row of scopedRows) {
        output.rows.push(row.cells);
      }

      output.lastColumn = Math.max(output.lastColumn, sheet.range.e.c);
      merged.push(entry.name);
    } catch (error) {
      skipped.push({
        name: entry.name,
        reason:
          error?.code === "ENOENT" ? "classeur introuvable" : "lecture du classeur impossible",
      });
    }
  }

  return {
    buffer: merged.length > 0 ? buildWorkbookBuffer(output) : null,
    merged,
    skipped,
  };
}
