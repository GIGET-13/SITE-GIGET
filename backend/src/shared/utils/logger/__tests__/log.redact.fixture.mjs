/**
 * Émet sur la sortie standard les journaux produits par une requête HTTP qui
 * échoue en portant des valeurs sensibles.
 *
 * Sert de fixture à `log.redact.test.js` : lancé en `NODE_ENV=production`, le
 * logger écrit du JSON (aucun transport), exactement comme le service Windows
 * qui redirige sa sortie vers un fichier de journal.
 */
import express from "express";
import { ApiError } from "#shared/errors/ApiError";
import { errorHandler } from "#shared/middlewares/errorHandler.middleware";
import { logger } from "../log.js";

const SECRET = process.env.LOG_REDACT_FIXTURE_SECRET || "s3cret-redact-fixture-value";

const app = express();
app.use(express.json());

app.post("/utilisateurs", (req, res, next) => {
  const error = new ApiError(500, "Échec de création d'utilisateur", {
    password: req.body.password,
    nested: { list: [{ token: req.body.token }] },
  });

  // Forme réaliste : une erreur qui transporte la requête d'un appel sortant.
  error.request = { body: req.body, headers: req.headers };
  error.refreshToken = req.body.refreshToken;

  next(error);
});

app.use(errorHandler);

const server = app.listen(0);
await new Promise((resolve) => server.once("listening", resolve));
const { port } = server.address();

await fetch(`http://127.0.0.1:${port}/utilisateurs`, {
  method: "POST",
  headers: {
    authorization: `Bearer ${SECRET}`,
    "content-type": "application/json",
    cookie: `sid=${SECRET}`,
  },
  body: JSON.stringify({
    password: SECRET,
    refreshToken: SECRET,
    token: SECRET,
    username: "utilisateur-visible",
  }),
}).then((response) => response.text());

server.close();

await new Promise((resolve) => {
  if (typeof logger.flush === "function") {
    logger.flush(resolve);
    return;
  }
  setTimeout(resolve, 100);
});
