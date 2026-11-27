import { sendEmail } from "../services/sendEmail.service.js";

export async function sendEmailController(req, res, next) {
  const { to, subject, content, attachments, status, type, adherent } = req.body || {};

  const errors = [];
  if (!Array.isArray(to) || to.length === 0) {
    errors.push("Le champ 'to' est requis et doit être un tableau non vide.");
  }
  if (!subject || typeof subject !== "string") {
    errors.push("Le champ 'subject' est requis.");
  }
  if (content === undefined || content === null || typeof content !== "string") {
    errors.push("Le champ 'content' est requis.");
  }
  if (!Array.isArray(attachments)) {
    errors.push("Le champ 'attachments' est requis et doit être un tableau.");
  }
  if (status === undefined || status === null || typeof status !== "number") {
    errors.push("Le champ 'status' est requis.");
  }
  if (!type || typeof type !== "string") {
    errors.push("Le champ 'type' est requis.");
  }
  if (!adherent || typeof adherent !== "string") {
    errors.push("Le champ 'adherent' est requis.");
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: errors[0],
    });
  }

  try {
    const result = await sendEmail(req.body);

    if (result.error) {
      return res.status(result.error.status).json(result.error.body);
    }

    return res.status(200).json(result);
  } catch (error) {
    req.log?.error?.(`Erreur lors de l'envoi de l'email: ${error.message}`);
    return next(error);
  }
}
