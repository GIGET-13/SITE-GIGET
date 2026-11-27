import fs from "node:fs";
import path from "node:path";
import { RapportsModel } from "#shared/models/rapport.model";
import { logError } from "#shared/utils/logger/log";
import {
  extractExcelColumns,
  extractPrestataireFromPdf,
} from "../services/extractPrestataire.service.js";

export async function extractPrestataireController(req, res) {
  try {
    const rapports = await RapportsModel.find({
      category: "VD ASCENSEUR",
      status: 3,
      date: { $gte: "2025-01-01" },
    }).limit(50);

    if (!rapports.length) {
      return res.status(404).json({ message: "Aucun rapport VD ASCENSEUR trouvé." });
    }

    const results = [];

    for (let i = 0; i < rapports.length; i++) {
      const rapport = rapports[i];
      const result = {
        name: rapport.name || `Rapport_${i}`,
      };

      try {
        const pdfPath = path.join(process.cwd(), rapport.filepath, `${rapport.name}.pdf`);

        if (!fs.existsSync(pdfPath)) {
          throw new Error("Fichier PDF introuvable.");
        }

        const buffer = fs.readFileSync(pdfPath);
        const prestataire = await extractPrestataireFromPdf(buffer);

        result.prestataire_name = prestataire;
      } catch (error) {
        result.err = `Erreur PDF: ${error.message}`;
      }

      try {
        const xlsxPath = path.join(process.cwd(), rapport.filepath, `${rapport.name}.xlsx`);

        if (fs.existsSync(xlsxPath)) {
          const xlsxBuffer = fs.readFileSync(xlsxPath);
          const { columns } = extractExcelColumns(xlsxBuffer);
          result.columns = columns;
        }
      } catch (error) {
        result.err = `${result.err ? `${result.err} | ` : ""}Erreur XLSX: ${error.message}`;
      }

      results.push(result);
    }

    const logsDir = path.resolve(process.cwd(), "logs");

    if (!fs.existsSync(logsDir)) {
      fs.mkdirSync(logsDir, { recursive: true });
    }

    const logPath = path.join(logsDir, "extract_prestataire_response.json");
    fs.writeFileSync(logPath, JSON.stringify(results, null, 2), "utf8");

    return res.status(200).json({ results });
  } catch (error) {
    logError(`Erreur lors de l'extraction des prestataires: ${error.message}`);
    return res.status(500).json({ message: "Erreur lors de l'extraction des prestataires." });
  }
}
