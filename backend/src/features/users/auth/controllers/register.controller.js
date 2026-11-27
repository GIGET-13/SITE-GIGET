import { validateCreateUserInput } from "#features/users/validation/createUser.validator";
import { provisionUserFromRegistration } from "../../services/provisioning.service.js";

export async function registerController(req, res) {
  const validation = validateCreateUserInput(req.body);

  if (!validation.isValid) {
    res.status(400).json({ message: validation.errors[0] });
    return;
  }

  try {
    const result = await provisionUserFromRegistration(validation.data, req.file);

    if (result.error) {
      res.status(result.error.status).json(result.error.body);
      return;
    }

    res.status(201).json({ user: result.user });
  } catch (error) {
    res.status(400).json({
      message: "Erreur à la création",
      error: error.message,
    });
  }
}
