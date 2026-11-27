import { Router } from "express";
import { listEmailTemplatesController } from "../controllers/listEmailTemplates.controller.js";

const router = Router();

router.get("/emails", listEmailTemplatesController);

export const templatesRoute = router;
