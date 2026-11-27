import { selectApiGigetSso } from "../../services/sso/sso.service.js";

export async function selectApiGigetSsoController(req, res) {
  const result = await selectApiGigetSso(req.headers, req.body);

  if (result.error) {
    res.status(result.error.status).json(result.error.body);
    return;
  }

  res.status(200).json(result);
}
