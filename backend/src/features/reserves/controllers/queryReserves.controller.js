import { resolveRequestIdentity } from "#features/users/auth/middlewares/apiAuth.middleware";
import { logError } from "#shared/utils/logger/log";
import {
  fetchReserves,
  normalizeReserveView,
  parseReserveFilters,
  resolveViewerScope,
} from "../services/reservesQuery.service.js";

/**
 * Liste paginée des réserves visibles par le lecteur (prestataire ou adhérent).
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 */
export async function queryReservesController(req, res) {
  const { view, page, limit, search, sort, sortDirection, filters } = req.body || {};

  // Identité : clé de session vérifiée (req.user) ; repli transitoire sur
  // l'identité déclarée par le client pendant la période de compatibilité.
  const identity = resolveRequestIdentity(req);
  const { scope, error } = resolveViewerScope({ id: identity.userId, role: identity.role });
  if (error) {
    res.status(error.status).json({ success: false, message: error.message });
    return;
  }

  try {
    const result = await fetchReserves({
      scope,
      view: normalizeReserveView(view),
      filters: parseReserveFilters(filters),
      search,
      sort,
      sortDirection,
      page,
      limit,
    });

    res.status(200).json({ success: true, ...result });
  } catch (error_) {
    logError("Erreur lors de la lecture des réserves", error_);
    res.status(500).json({
      success: false,
      message: "Erreur lors du chargement des réserves.",
    });
  }
}
