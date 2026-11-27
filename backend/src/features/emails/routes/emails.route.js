import { Router } from "express";
import { getEmailByIdController } from "../controllers/getEmailById.controller.js";
import { listEmailsController } from "../controllers/listEmails.controller.js";
import { sendEmailController } from "../controllers/sendEmail.controller.js";

const router = Router();

router.get("/", listEmailsController);
router.get("/:id", getEmailByIdController);
router.post("/send", sendEmailController);

export const emailsRoute = router;
