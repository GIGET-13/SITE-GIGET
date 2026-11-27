import { listUsersEmailsByRole } from "../services/listUsersEmailsByRole.service.js";

export async function listUsersEmailsByRoleController(req, res) {
  try {
    const emailsByRole = await listUsersEmailsByRole();
    res.status(200).json(emailsByRole);
  } catch (error) {
    res.status(500).json({
      message: "Erreur lors de la récupération des emails",
      error: error.message,
    });
  }
}
