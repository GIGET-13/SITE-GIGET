import { resolveRequestIdentity } from "#features/users/auth/middlewares/apiAuth.middleware";
import { logError } from "#shared/utils/logger/log";
import {
  fetchReserveSummary,
  parseReserveFilters,
  resolveViewerScope,
} from "../services/reservesQuery.service.js";

/**
 * Indicateurs globaux + agrégat par résidence (cartes et comparaison).
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 */
export async function summaryReservesController(req, res) {
  const { filters, search } = req.body || {};

  // Identité : clé de session vérifiée (req.user) ; repli transitoire sur
  // l'identité déclarée par le client pendant la période de compatibilité.
  const identity = resolveRequestIdentity(req);
  const { scope, error } = resolveViewerScope({ id: identity.userId, role: identity.role });
  if (error) {
    res.status(error.status).json({ success: false, message: error.message });
    return;
  }

  try {
    const summary = await fetchReserveSummary({
      scope,
      filters: parseReserveFilters(filters),
      search,
    });

    res.status(200).json({ success: true, ...summary });
  } catch (error_) {
    logError("Erreur lors du calcul du résumé des réserves", error_);
    res.status(500).json({
      success: false,
      message: "Erreur lors du chargement des statistiques.",
    });
  }
}
