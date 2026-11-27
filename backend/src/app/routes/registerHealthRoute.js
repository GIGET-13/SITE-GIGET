export function registerHealthRoute(app, options = {}) {
  const { environment = "development" } = options;

  const healthHandler = (_req, res) => {
    res.status(200).json({
      success: true,
      data: {
        service: "giget-backend",
        environment,
        status: "ok",
        timestamp: new Date().toISOString(),
      },
    });
  };

  // Adresse canonique : `/api/health`, la même dans les trois backends.
  // `/health` reste exposée pour la compatibilité (accès direct au processus
  // et reverse proxy) — cf. documentation « GIGET → API → Santé ».
  app.get("/api/health", healthHandler);
  app.get("/health", healthHandler);
}
