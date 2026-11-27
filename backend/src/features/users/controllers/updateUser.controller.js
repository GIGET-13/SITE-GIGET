import { updateUser } from "../services/updateUser.service.js";
import { validateUpdateUserInput } from "../validation/updateUser.validator.js";

export async function updateUserController(req, res) {
  // Adresse canonique `PUT /api/users/:id` ; l'alias historique
  // `POST /api/users/edit` portait l'identifiant dans le corps multipart.
  const validation = validateUpdateUserInput({
    ...(req.body || {}),
    _id: req.params.id || req.body?._id,
  });

  if (!validation.isValid) {
    res.status(400).json({ message: validation.errors[0] });
    return;
  }

  try {
    const result = await updateUser(validation.data, req.file);

    if (result.error) {
      res.status(result.error.status).json(result.error.body);
      return;
    }

    res.status(200).json(result);
  } catch (error) {
    res.status(500).json({
      message: "Erreur lors de la mise à jour de l'utilisateur",
      error: error.message,
    });
  }
}
