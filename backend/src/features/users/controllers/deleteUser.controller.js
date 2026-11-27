import { deleteUserById } from "../services/deleteUser.service.js";
import { validateDeleteUserInput } from "../validation/deleteUser.validator.js";

export async function deleteUserController(req, res) {
  // Adresse canonique `DELETE /api/users/:id` ; l'alias historique
  // `POST /api/users/delete` portait l'identifiant dans le corps.
  const validation = validateDeleteUserInput({ _id: req.params.id || req.body?._id });

  if (!validation.isValid) {
    res.status(400).json({ message: validation.errors[0] });
    return;
  }

  try {
    const deletedUser = await deleteUserById(validation.data._id);

    if (!deletedUser) {
      res.status(404).json({ message: "Utilisateur non trouvé." });
      return;
    }

    res.status(200).json({
      message: "Utilisateur supprimé avec succès.",
      _id: deletedUser._id,
    });
  } catch (error) {
    res.status(500).json({
      message: "Erreur lors de la suppression de l'utilisateur",
      error: error.message,
    });
  }
}
