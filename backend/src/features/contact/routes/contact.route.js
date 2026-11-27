import { Router } from "express";
import { contactRateLimit } from "#shared/middlewares/contactRateLimit.middleware";
import { sendContactMessageController } from "../controllers/sendContactMessage.controller.js";

export const contactRoute = Router();

contactRoute.post("/send", contactRateLimit, sendContactMessageController);

contactRoute.all(/.*/, (req, res) => {
  // Contrat d'erreur unique GIGET : enveloppe `{ success: false, error: {
  // message, details } }` (cf. documentation « Référence API » § Format
  // d'erreur).
  res.status(501).json({
    success: false,
    error: {
      message: "Feature 'contact' non encore totalement migrée dans backend-2.",
      details: {
        method: req.method,
        path: req.originalUrl,
      },
    },
  });
});
