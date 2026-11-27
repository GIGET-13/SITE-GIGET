import pdfParse from "pdf-parse/lib/pdf-parse.js";
import XLSX from "xlsx";

export async function extractPrestataireFromPdf(buffer) {
  try {
    const options = { max: 1 };
    const { text: page1Text } = await pdfParse(buffer, options);

    const prestataireRegex = /Prestataire\s*:(.*?)Appareil mis à l'arrêt\s*:/s;
    const match = page1Text.match(prestataireRegex);

    if (!match || !match[1]) {
      throw new Error("Texte Prestataire non trouvé dans la page 1 du PDF.");
    }

    return match[1].trim().replace(/\s+/g, " ");
  } catch (error) {
    throw new Error(`Erreur lors de l'extraction du texte : ${error.message}`);
  }
}

export function extractExcelColumns(buffer) {
  try {
    const workbook = XLSX.read(buffer, { type: "buffer" });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const range = XLSX.utils.decode_range(worksheet["!ref"]);

    const columns = {};
    let rowCount = 0;

    for (let C = range.s.c; C <= range.e.c; ++C) {
      const headerAddress = XLSX.utils.encode_cell({ r: range.s.r, c: C });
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
      const columnValues = {};

      for (let R = range.s.r + 1; R <= range.e.r; ++R) {
        const cellAddress = XLSX.utils.encode_cell({ r: R, c: C });
        const cell = worksheet[cellAddress];
        let cellValue = cell ? cell.v : null;

        if (typeof cellValue === "string") {
          cellValue = cellValue.replace(/[\r\n]+/g, " ").trim();
        }

        const isMaybeDate = columnTitle.toLowerCase().includes("date");

        if (cell && cell.t === "n" && isMaybeDate) {
          const jsDate = XLSX.SSF.parse_date_code(cell.v);
          if (jsDate) {
            const pad = (n) => String(n).padStart(2, "0");
            cellValue = `${pad(jsDate.d)}/${pad(jsDate.m)}/${jsDate.y}`;
          }
        }

        columnValues[R - (range.s.r + 1)] = cellValue ?? null;
      }

      columns[columnTitle] = columnValues;

      const currentCount = Object.keys(columnValues).length;
      if (currentCount > rowCount) {
        rowCount = currentCount;
      }
    }

    return { columns };
  } catch (error) {
    throw new Error(`Erreur lors de l'extraction du fichier Excel : ${error.message}`);
  }
}
