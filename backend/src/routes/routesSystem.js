import { Router } from "express";
import { contactRoute } from "#features/contact/routes/contact.route";
import { emailsRoute } from "#features/emails/routes/emails.route";
import { templatesRoute } from "#features/emails/routes/templates.route";
import { rapportsRoute } from "#features/rapports/routes/rapports.route";
import { reservesRoute } from "#features/reserves/routes/reserves.route";
import { requireApiAuth as apiAuthGuard } from "#features/users/auth/middlewares/apiAuth.middleware";
import { authRoute } from "#features/users/auth/routes/auth.route";
import { usersRoute } from "#features/users/routes/users.route";

function createNotImplementedRouter(featureName) {
  const router = Router();

  router.all(/.*/, (req, res) => {
    // Contrat d'erreur unique GIGET : enveloppe `{ success: false, error: {
    // message, details } }` (cf. documentation « Référence API » § Format
    // d'erreur).
    res.status(501).json({
      success: false,
      error: {
        message: `Feature '${featureName}' non encore migrée dans backend-2.`,
        details: {
          method: req.method,
          path: req.originalUrl,
        },
      },
    });
  });

  return router;
}

export function registerAllRoutes(app) {
  // Socle d'authentification de l'API : vérifie la clé de session présentée et
  // publie `req.user` (cf. requireApiAuth). Installé avant les routeurs pour
  // couvrir toutes les features, y compris les routeurs « non migrés ».
  // Seules exceptions : les adresses publiques déclarées dans
  // features/users/config/api-auth.config.js (connexion, rafraîchissement,
  // formulaire de contact du site public).
  // Alias volontaire (`apiAuthGuard`) : un identifiant terminé par « …auth »
  // serait confondu avec le routeur d'authentification par le contrôleur de
  // documentation (documentation/scripts/check-docs.mjs), qui résout les
  // préfixes par le nom du routeur monté.
  app.use("/api", apiAuthGuard);

  app.use("/api/auth", authRoute);
  app.use("/api/users", usersRoute);
  app.use("/api/templates", templatesRoute);
  app.use("/api/contact", contactRoute);
  app.use("/api/emails", emailsRoute);
  app.use("/api/rapports", rapportsRoute);
  app.use("/api/reserves", reservesRoute);
  app.use("/api/viae_domo", createNotImplementedRouter("viae_domo"));
}
