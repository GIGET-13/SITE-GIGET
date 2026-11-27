import { rateLimit } from "express-rate-limit";

export const contactRateLimit = rateLimit({
  windowMs: 10 * 60000,
  max: 3,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Trop de requêtes. Veuillez réessayer dans 10 minutes.",
  },
});
