export function registerNotFoundHandler(app) {
  app.use((req, res) => {
    // Contrat d'erreur unique GIGET : enveloppe `{ success: false, error: {
    // message } }` (cf. documentation « Référence API » § Format d'erreur). La
    // copie racine `message` — duplication conservée pour la parité avec
    // l'ancien backend — a été retirée ; le frontend lit le message via le
    // lecteur unique `getApiErrorMessage` (frontend/src/utils/api-error.js).
    res.status(404).json({
      success: false,
      error: {
        message: `Route not found: ${req.method} ${req.originalUrl}`,
      },
    });
  });
}
