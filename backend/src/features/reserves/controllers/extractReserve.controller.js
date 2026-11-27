import { RapportsModel } from "#shared/models/rapport.model";
import { extractReserveFromRapport } from "../services/extractReserveFromRapport.service.js";

const EXCEL_EXTENSIONS = ["xlsx", "xls", "xlsm", "xlsb"];

/**
 * Import des réserves depuis les classeurs Excel des rapports.
 *
 * L'extraction est **non destructive** : les lignes déjà connues sont
 * conservées et les champs saisis (date de levée, commentaire, photos, devis)
 * ne sont jamais écrasés.
 *
 * Toute catégorie est traitée par défaut (VD ASCENSEUR, VD PAG, …) : seul le
 * fait de posséder un classeur Excel compte. Le script `npm run reserves:etl`
 * reste la voie recommandée pour un import complet ; cette route sert aux
 * rattrapages ponctuels.
 *
 * Paramètres optionnels : `?rapportId=<id>`, `?limit=N`, `?dryRun=1`,
 * `?statuses=0`, `?categories=VD AE,MPVD AE`, `?onlyNeverChecked=0`.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} next
 */
export async function extractReserveController(req, res, next) {
  try {
    const { rapportId, limit, dryRun, categories, statuses, onlyNeverChecked } = req.query || {};
    const dryRunEnabled = dryRun === "1" || dryRun === "true";
    const includeAlreadyChecked = onlyNeverChecked === "0" || onlyNeverChecked === "false";
    const requestedLimit = Number.parseInt(limit, 10);

    const query = { extensions: { $in: EXCEL_EXTENSIONS } };

    if (rapportId) {
      query._id = rapportId;
    } else if (!includeAlreadyChecked) {
      // Par défaut on ne retraite que les rapports jamais analysés : un rapport
      // déjà analysé (réserves présentes ou non) n'est pas relu inutilement.
      query.reserveCheckedAt = null;
    }

    if (categories) {
      query.category = {
        $in: String(categories)
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean),
      };
    }

    const parsedStatuses = String(statuses || "")
      .split(",")
      .map((value) => Number.parseInt(value.trim(), 10))
      .filter(Number.isInteger);

    if (parsedStatuses.length > 0) {
      query.status = { $in: parsedStatuses };
    }

    const rapports = await RapportsModel.find(query)
      .sort({ date: 1, _id: 1 })
      .limit(Number.isInteger(requestedLimit) && requestedLimit > 0 ? requestedLimit : 0)
      .lean();

    if (rapports.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Aucun rapport porteur d'un classeur Excel ne correspond à cette sélection.",
      });
    }

    const results = [];

    for (const rapport of rapports) {
      try {
        const result = await extractReserveFromRapport(rapport, { dryRun: dryRunEnabled });

        results.push({
          rapportId: String(rapport._id),
          name: rapport.name,
          success: result.status !== "error",
          message: result.state?.reserveSyncMessage || result.status,
          status: result.status,
          syncStatus: result.state?.reserveSyncStatus || null,
          lines: result.detected?.lignes || 0,
          reserveCheckedAt: result.state?.reserveCheckedAt || null,
          reserve: result.reserve ? result.reserve.toObject() : null,
        });
      } catch (error) {
        results.push({
          rapportId: String(rapport._id),
          name: rapport.name,
          success: false,
          message: error.message,
          status: "error",
          reserve: null,
        });
      }
    }

    return res.status(200).json({ success: true, dryRun: dryRunEnabled, results });
  } catch (err) {
    req.log?.error?.(`Erreur lors de l'extraction des réserves : ${err.message}`);
    return next(err);
  }
}
