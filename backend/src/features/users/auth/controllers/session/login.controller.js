import { loginUser } from "../../services/session/login.service.js";
import { validateLoginInput } from "../../validation/session/login.validator.js";

export async function loginController(req, res) {
  const validation = validateLoginInput(req.body);

  if (!validation.isValid) {
    res.status(400).json({
      message: "Payload de connexion invalide",
      details: validation.errors,
    });
    return;
  }

  const data = await loginUser(validation.data.username, validation.data.password);

  if (!data) {
    res.status(401).json({ message: "Identifiants invalides" });
    return;
  }

  res.status(200).json(data);
}
