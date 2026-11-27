import { ApiError } from "../errors/ApiError.js";
import { logError } from "../utils/logger/log.js";

export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    next(error);
    return;
  }

  const status = error instanceof ApiError ? error.status : 500;
  const message = error instanceof ApiError ? error.message : "Erreur interne du serveur";
  const details = error instanceof ApiError ? error.details : undefined;
  const code = error instanceof ApiError ? error.code : undefined;

  if (status >= 500) {
    logError(`Erreur serveur sur ${req.method} ${req.originalUrl}`, error);
  }

  res.status(status).json({
    success: false,
    // Contrat d'erreur unique GIGET : enveloppe `{ success: false, error: {
    // message, code?, details? } }` (cf. documentation « Référence API » §
    // Format d'erreur). La copie racine `message` — duplication conservée pour
    // la parité avec l'ancien backend — a été retirée ; le frontend lit le
    // message via le lecteur unique `getApiErrorMessage`
    // (frontend/src/utils/api-error.js), qui accepte aussi la forme courte
    // `{ success: false, message }` des contrôleurs de routes métier.
    error: {
      message,
      ...(code ? { code } : {}),
      ...(details !== undefined ? { details } : {}),
    },
  });
}
