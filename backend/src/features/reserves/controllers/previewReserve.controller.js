import mongoose from "mongoose";
import { RapportsModel } from "#shared/models/rapport.model";
import { logError } from "#shared/utils/logger/log";
import { readRapportReserves } from "../services/extractReserveFromRapport.service.js";
import {
  buildReserveUserIndex,
  resolveRapportReserveUsers,
} from "../services/reserveUserResolver.service.js";

const PREVIEW_LINE_LIMIT = 40;

/**
 * Aperçu en lecture seule des réserves détectées dans le classeur d'un rapport,
 * utilisé par la modale de validation des rapports en attente.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 */
export async function previewReserveController(req, res) {
  const rapportId = String(req.query?.rapportId || req.body?.rapportId || "").trim();

  if (!mongoose.Types.ObjectId.isValid(rapportId)) {
    res.status(400).json({ success: false, message: "Identifiant de rapport invalide." });
    return;
  }

  try {
    const rapport = await RapportsModel.findById(rapportId).lean();

    if (!rapport) {
      res.status(404).json({ success: false, message: "Rapport non trouvé." });
      return;
    }

    const parsed = readRapportReserves(rapport);
    const index = await buildReserveUserIndex();
    const resolved = await resolveRapportReserveUsers(rapport, {
      index,
      nomPrestataire: parsed.baseData?.nomPrestataire,
      bailleur: parsed.baseData?.bailleur,
    });

    const lines = [
      ...parsed.reservesContrat.map((line) => ({ type: "contrat", ...line })),
      ...parsed.reservesProprietaire.map((line) => ({ type: "proprietaire", ...line })),
    ];

    const ignoredContrat = parsed.ignoredReservesContrat?.length || 0;
    const ignoredProprietaire = parsed.ignoredReservesProprietaire?.length || 0;

    res.status(200).json({
      success: true,
      excelFound: Boolean(parsed.excelPath),
      error: parsed.error,
      // Lignes du classeur écartées car hors résidence (colonne F) /
      // localisation (colonne K) du rapport.
      ignored: {
        contrat: ignoredContrat,
        proprietaire: ignoredProprietaire,
        total: ignoredContrat + ignoredProprietaire,
      },
      scope: parsed.scope || null,
      scopeHeaders: parsed.scopeHeaders || null,
      detected: {
        contrat: parsed.reservesContrat.length,
        proprietaire: parsed.reservesProprietaire.length,
        lignes: lines.length,
        prestataireName: parsed.baseData?.nomPrestataire || null,
        adherentName: parsed.baseData?.bailleur || null,
      },
      resolution: {
        prestataire: resolved.prestataire
          ? {
              _id: String(resolved.prestataire._id),
              username: resolved.prestataire.username,
              matchedBy: resolved.prestataireMatchedBy,
            }
          : null,
        adherent: resolved.adherent
          ? {
              _id: String(resolved.adherent._id),
              username: resolved.adherent.username,
              matchedBy: resolved.adherentMatchedBy,
            }
          : null,
        candidates: resolved.candidates,
      },
      lines: lines.slice(0, PREVIEW_LINE_LIMIT),
      truncated: lines.length > PREVIEW_LINE_LIMIT,
    });
  } catch (error_) {
    logError("Erreur lors de l'aperçu des réserves d'un rapport", error_);
    res.status(500).json({
      success: false,
      message: "Erreur lors de la lecture du fichier Excel du rapport.",
    });
  }
}
