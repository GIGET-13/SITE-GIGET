import { refreshTokens } from "../../services/session/refresh.service.js";
import { validateRefreshInput } from "../../validation/session/refresh.validator.js";

export async function refreshController(req, res) {
  const validation = validateRefreshInput(req.body);

  if (!validation.isValid) {
    res.status(400).json({
      message: "Payload de refresh invalide",
      details: validation.errors,
    });
    return;
  }

  try {
    const data = await refreshTokens(validation.data.refreshToken);

    if (!data) {
      res.status(401).json({ message: "Token invalide" });
      return;
    }

    res.status(200).json(data);
  } catch {
    res.status(401).json({ message: "Token invalide" });
  }
}
