import { listEmails } from "../services/listEmails.service.js";

export async function listEmailsController(req, res, next) {
  try {
    const emails = await listEmails();

    return res.status(200).json({
      success: true,
      emails,
    });
  } catch (error) {
    req.log?.error?.(`Erreur lors de la récupération des emails: ${error.message}`);
    return next(error);
  }
}
