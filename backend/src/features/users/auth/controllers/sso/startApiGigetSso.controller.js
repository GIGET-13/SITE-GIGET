import { startApiGigetSso } from "../../services/sso/sso.service.js";

export async function startApiGigetSsoController(req, res) {
  const result = await startApiGigetSso(req.headers);

  if (result.error) {
    res.status(result.error.status).json(result.error.body);
    return;
  }

  res.status(200).json(result);
}
