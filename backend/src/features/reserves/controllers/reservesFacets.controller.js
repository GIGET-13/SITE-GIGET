import { resolveRequestIdentity } from "#features/users/auth/middlewares/apiAuth.middleware";
import { logError } from "#shared/utils/logger/log";
import { fetchReserveFacets, resolveViewerScope } from "../services/reservesQuery.service.js";

/**
 * Valeurs disponibles pour les filtres, restreintes au périmètre du lecteur.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 */
export async function reservesFacetsController(req, res) {
  // Identité : clé de session vérifiée (req.user) ; repli transitoire sur
  // l'identité déclarée par le client pendant la période de compatibilité.
  const identity = resolveRequestIdentity(req);
  const { scope, error } = resolveViewerScope({ id: identity.userId, role: identity.role });
  if (error) {
    res.status(error.status).json({ success: false, message: error.message });
    return;
  }

  try {
    const facets = await fetchReserveFacets({ scope });
    res.status(200).json({ success: true, facets });
  } catch (error_) {
    logError("Erreur lors du calcul des facettes de réserves", error_);
    res.status(500).json({
      success: false,
      message: "Erreur lors du chargement des filtres.",
    });
  }
}
