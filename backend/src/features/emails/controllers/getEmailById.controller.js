import { getEmailById } from "../services/getEmailById.service.js";

export async function getEmailByIdController(req, res, next) {
  try {
    const result = await getEmailById(req.params.id);

    if (result.error) {
      return res.status(result.error.status).json(result.error.body);
    }

    return res.status(200).json({
      success: true,
      email: result.email,
    });
  } catch (error) {
    req.log?.error?.(`Erreur lors de la récupération de l'email par ID: ${error.message}`);
    return next(error);
  }
}
