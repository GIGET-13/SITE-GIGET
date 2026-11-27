import { Router } from "express";
import { asyncHandler } from "#shared/middlewares/async/asyncHandler.middleware";
import { deprecationNotice } from "#shared/middlewares/deprecation.middleware";
import {
  changeRapportStatusController,
  deleteRapportController,
  downloadMergedRapportsController,
  downloadRapportsController,
  getRapportBase64Controller,
  getRapportsStatusController,
  getRapportsStatusFacetsController,
  updateRapportFilesController,
} from "../controllers/rapports-crud.controller.js";
import { extractPrestataireController } from "../controllers/rapports-prestataire.controller.js";
import {
  changeRapportRelanceController,
  sendRapportRelanceController,
} from "../controllers/rapports-relance.controller.js";
import {
  registerAaSiteController,
  scanAaSiteController,
} from "../controllers/rapports-scan.controller.js";

export const rapportsRoute = Router();

rapportsRoute.get("/status", asyncHandler(getRapportsStatusController));
rapportsRoute.get("/status/facets", asyncHandler(getRapportsStatusFacetsController));
rapportsRoute.get("/:id/file", asyncHandler(getRapportBase64Controller));
rapportsRoute.get("/scan-aa-site", asyncHandler(scanAaSiteController));
rapportsRoute.post("/download", asyncHandler(downloadRapportsController));
rapportsRoute.post("/download-merged", asyncHandler(downloadMergedRapportsController));
rapportsRoute.post("/:id/status", asyncHandler(changeRapportStatusController));
rapportsRoute.post("/:id/relance", asyncHandler(changeRapportRelanceController));
rapportsRoute.post("/:id/relance/send", asyncHandler(sendRapportRelanceController));
rapportsRoute.post("/register-aa-site", asyncHandler(registerAaSiteController));
rapportsRoute.post("/update-files", asyncHandler(updateRapportFilesController));
rapportsRoute.post("/extract_prestataire", asyncHandler(extractPrestataireController));
rapportsRoute.delete("/:id", asyncHandler(deleteRapportController));

// Compatibilité (déprécié) — anciennes adresses conservées le temps de la
// phase de compatibilité ; cf. documentation « API GIGET → conventions ».
rapportsRoute.get(
  "/base64",
  deprecationNotice("/api/rapports/:id/file"),
  asyncHandler(getRapportBase64Controller),
);
rapportsRoute.post(
  "/change-status",
  deprecationNotice("/api/rapports/:id/status"),
  asyncHandler(changeRapportStatusController),
);
rapportsRoute.post(
  "/change-relance",
  deprecationNotice("/api/rapports/:id/relance"),
  asyncHandler(changeRapportRelanceController),
);
rapportsRoute.post(
  "/send-relance",
  deprecationNotice("/api/rapports/:id/relance/send"),
  asyncHandler(sendRapportRelanceController),
);
rapportsRoute.delete(
  "/delete/:_id",
  deprecationNotice("/api/rapports/:id"),
  asyncHandler(deleteRapportController),
);
