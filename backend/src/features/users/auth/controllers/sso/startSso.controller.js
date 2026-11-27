import { startViaedomoSso } from "../../services/sso/sso.service.js";

export async function startSsoController(req, res) {
  const result = await startViaedomoSso(req.headers);

  if (result.error) {
    res.status(result.error.status).json(result.error.body);
    return;
  }

  res.status(200).json(result);
}
