import { Router } from "express";
import { asyncHandler } from "#shared/middlewares/async/asyncHandler.middleware";
import { deprecationNotice } from "#shared/middlewares/deprecation.middleware";
import { appareilReservesController } from "../controllers/appareilReserves.controller.js";
import { associateReserveController } from "../controllers/associateReserve.controller.js";
import { extractReserveController } from "../controllers/extractReserve.controller.js";
import { listReservesByPrestataireController } from "../controllers/listReservesByPrestataire.controller.js";
import {
  updateReserveController,
  uploadReservePhotoController,
} from "../controllers/mutateReserve.controller.js";
import { previewReserveController } from "../controllers/previewReserve.controller.js";
import { queryReservesController } from "../controllers/queryReserves.controller.js";
import { reservesFacetsController } from "../controllers/reservesFacets.controller.js";
import { summaryReservesController } from "../controllers/summaryReserves.controller.js";
import { syncPendingReservesController } from "../controllers/syncPendingReserves.controller.js";
import {
  requireReserveMultipartRequest,
  reservePhotoUploadMiddleware,
} from "../middlewares/reserveMultipart.middleware.js";

export const reservesRoute = Router();

// Lecture (espace « Réserves » des prestataires et des adhérents)
reservesRoute.post("/query", asyncHandler(queryReservesController));
reservesRoute.post("/appareil", asyncHandler(appareilReservesController));
reservesRoute.get("/facets", asyncHandler(reservesFacetsController));
reservesRoute.post("/summary", asyncHandler(summaryReservesController));
reservesRoute.get("/preview", asyncHandler(previewReserveController));
reservesRoute.post("/associate", asyncHandler(associateReserveController));
// Rattrapage borné du pré-remplissage des réserves des rapports en attente.
reservesRoute.post("/sync-pending", asyncHandler(syncPendingReservesController));

// Exploitation
reservesRoute.get("/extraction", asyncHandler(extractReserveController));
reservesRoute.post("/by-prestataire", listReservesByPrestataireController);
reservesRoute.put("/:id", updateReserveController);
reservesRoute.post(
  "/upload-photo",
  requireReserveMultipartRequest,
  reservePhotoUploadMiddleware,
  uploadReservePhotoController,
);

// Compatibilité (déprécié) — ancienne adresse conservée le temps de la phase
// de compatibilité ; cf. documentation « API GIGET → conventions ».
reservesRoute.get(
  "/extract_reserve",
  deprecationNotice("/api/reserves/extraction"),
  asyncHandler(extractReserveController),
);
