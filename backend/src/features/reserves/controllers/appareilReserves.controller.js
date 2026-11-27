import { resolveRequestIdentity } from "#features/users/auth/middlewares/apiAuth.middleware";
import { logError } from "#shared/utils/logger/log";
import {
  fetchAppareilReserves,
  parseReserveFilters,
  resolveViewerScope,
} from "../services/reservesQuery.service.js";

/**
 * Détail d'un appareil : toutes ses visites et leurs réserves, dans le
 * périmètre du lecteur (prestataire, adhérent ou administrateur).
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 */
export async function appareilReservesController(req, res) {
  const { numInstallation, filters } = req.body || {};

  // Identité : clé de session vérifiée (req.user) ; repli transitoire sur
  // l'identité déclarée par le client pendant la période de compatibilité.
  const identity = resolveRequestIdentity(req);
  const { scope, error } = resolveViewerScope({ id: identity.userId, role: identity.role });
  if (error) {
    res.status(error.status).json({ success: false, message: error.message });
    return;
  }

  try {
    const result = await fetchAppareilReserves({
      scope,
      numInstallation: numInstallation ?? null,
      filters: parseReserveFilters(filters),
    });

    res.status(200).json({ success: true, ...result });
  } catch (error_) {
    logError("Erreur lors de la lecture des réserves d'un appareil", error_);
    res.status(500).json({
      success: false,
      message: "Erreur lors du chargement des réserves de l'appareil.",
    });
  }
}
