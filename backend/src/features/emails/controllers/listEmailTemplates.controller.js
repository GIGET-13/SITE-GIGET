import { listEmailTemplates } from "../services/listEmailTemplates.service.js";

export async function listEmailTemplatesController(req, res, next) {
  try {
    const templates = await listEmailTemplates();

    return res.status(200).json({
      success: true,
      templates,
    });
  } catch (error) {
    req.log?.error?.(`Erreur lors de la récupération des templates: ${error.message}`);
    return next(error);
  }
}
