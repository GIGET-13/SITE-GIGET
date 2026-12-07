import mongoose from "mongoose";
import { RapportsModel } from "#shared/models/rapport.model";
import { logError } from "#shared/utils/logger/log";
import { extractReserveFromRapport } from "../services/extractReserveFromRapport.service.js";
import { buildReserveUserIndex } from "../services/reserveUserResolver.service.js";

const EXCEL_EXTENSIONS = ["xlsx", "xls", "xlsm", "xlsb"];
const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 25;

/**
 * Rattrapage borné du pré-remplissage des réserves pour les rapports en attente.
 *
 * Appelé par la page « Rapports en attente » après l'affichage de la liste :
 * les rapports déjà enregistrés avant l'ajout de la fonctionnalité n'ont jamais
 * été analysés (`reserveCheckedAt` absent) et la colonne « Réserve » resterait
 * vide sans ce passage.
 *
 * Corps : `{ rapportIds?: string[], limit?: number, force?: boolean }`.
 * Avec `rapportIds`, seuls ces rapports sont traités (ignorés s'ils ne sont pas
 * en attente ou sans classeur). Sans identifiants, seuls les rapports jamais
 * analysés le sont, sauf `force: true`.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 */
export async function syncPendingReservesController(req, res) {
  try {
    const body = req.body || {};
    const requestedIds = Array.isArray(body.rapportIds)
      ? body.rapportIds
          .filter((id) => mongoose.Types.ObjectId.isValid(String(id || "")))
          .map((id) => String(id))
      : [];
    const force = body.force === true;
    const requestedLimit = Number.parseInt(body.limit, 10);
    const limit = Math.min(
      Math.max(
        Number.isInteger(requestedLimit) && requestedLimit > 0 ? requestedLimit : DEFAULT_LIMIT,
        1,
      ),
      MAX_LIMIT,
    );

    const query = { status: 0, extensions: { $in: EXCEL_EXTENSIONS } };

    if (requestedIds.length > 0) {
      query._id = { $in: requestedIds };
    } else if (!force) {
      query.reserveCheckedAt = null;
    }

    const rapports = await RapportsModel.find(query).limit(limit).lean();

    if (rapports.length === 0) {
      res.status(200).json({ success: true, processed: 0, results: [] });
      return;
    }

    const index = await buildReserveUserIndex();
    const results = [];

    for (const rapport of rapports) {
      try {
        const result = await extractReserveFromRapport(rapport, { index, force });
        results.push({
          _id: String(rapport._id),
          name: rapport.name,
          detected: result.detected.lignes > 0,
          lines: result.detected.lignes,
          syncStatus: result.state.reserveSyncStatus,
          message: result.state.reserveSyncMessage || null,
        });
      } catch (error) {
        results.push({
          _id: String(rapport._id),
          name: rapport.name,
          detected: false,
          lines: 0,
          syncStatus: "error",
          message: error.message,
        });
      }
    }

    res.status(200).json({ success: true, processed: results.length, results });
  } catch (error) {
    logError("Erreur lors de la synchronisation des réserves des rapports en attente", error);
    res.status(500).json({
      success: false,
      message: "Erreur lors de la synchronisation des réserves des rapports en attente.",
    });
  }
}
