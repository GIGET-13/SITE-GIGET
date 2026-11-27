import { listUsers } from "../services/listUsers.service.js";

export async function listUsersController(req, res) {
  try {
    const users = await listUsers();
    res.status(200).json(users);
  } catch (error) {
    res.status(500).json({
      message: "Erreur lors de la récupération des utilisateurs",
      error: error.message,
    });
  }
}
