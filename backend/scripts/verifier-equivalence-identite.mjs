#!/usr/bin/env node
/**
 * Équivalence des deux sources d'identité de l'API — LECTURE SEULE.
 *
 * La garde d'authentification (`requireApiAuth`) accepte deux sources
 * d'identité pendant la période de compatibilité : la clé de session
 * (`Authorization: Bearer`) et, à défaut, l'identité déclarée par le client
 * (`userId` / `id` + `role`). Ce script compare les deux sur la **base
 * réellement configurée** et sur plusieurs routes : si les réponses sont
 * identiques octet pour octet, le changement de source d'identité ne modifie
 * pas le périmètre servi.
 *
 * Il ne fait que des lectures (`GET` / `POST` de consultation) : aucune
 * écriture, aucun `dropDatabase`, aucune création de document. À lancer depuis
 * `giget/backend`, avec la configuration voulue :
 *
 *   node --env-file=.env scripts/verifier-equivalence-identite.mjs
 *   node --env-file=.env scripts/verifier-equivalence-identite.mjs --user=<username>
 *
 * Sortie : une ligne par scénario (`IDENTIQUE` / `ÉCART`), plus un bilan. Code
 * de sortie 1 dès qu'un scénario diffère.
 */
import { createHash } from "node:crypto";

process.env.AUTH_API_MODE = "compat";

const mongoose = (await import("mongoose")).default;
const { createApp } = await import("../src/app/createApp.js");
const { signAccessToken } = await import(
  "../src/features/users/auth/services/tokens/jwt.service.js"
);
const { UserModel } = await import("../src/features/users/models/user.model.js");

const uri = String(process.env.MONGO_URI || "").trim();

if (!uri) {
  console.error("MONGO_URI absent : lancer avec --env-file=<fichier d'environnement>");
  process.exit(2);
}

const requestedUsername = process.argv
  .slice(2)
  .find((value) => value.startsWith("--user="))
  ?.split("=")[1];
const requestedRole = process.argv
  .slice(2)
  .find((value) => value.startsWith("--role="))
  ?.split("=")[1];

await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });

const cible = requestedUsername
  ? await UserModel.findOne({ username: requestedUsername }).lean()
  : requestedRole
    ? await UserModel.findOne({ role: requestedRole }).lean()
    : (await UserModel.findOne({ role: "Adhérent" }).lean()) ||
      (await UserModel.findOne({ role: "Prestataire" }).lean()) ||
      (await UserModel.findOne({}).lean());

if (!cible) {
  console.error("Aucun utilisateur à contrôler : sonde impossible.");
  process.exit(2);
}

const app = createApp({
  environment: "probe",
  enableHelmet: false,
  corsOptions: null,
  bodyLimitMb: 5,
  staticPaths: { imagesDir: "./img/users", documentsDir: "./documents" },
});

const server = await new Promise((resolve) => {
  const instance = app.listen(0, "127.0.0.1", () => resolve(instance));
});
const base = `http://127.0.0.1:${server.address().port}`;
const token = signAccessToken(cible);

console.log(`\nUtilisateur de contrôle : ${cible.username} (${cible.role}) id=${cible._id}`);

async function get(urlPath, { token: bearer } = {}) {
  const response = await fetch(`${base}${urlPath}`, {
    headers: bearer ? { Authorization: `Bearer ${bearer}` } : {},
    signal: AbortSignal.timeout(30000),
  });
  const text = await response.text();

  return {
    status: response.status,
    bytes: text.length,
    fingerprint: createHash("sha256").update(text).digest("hex").slice(0, 16),
  };
}

const scenarios = [
  {
    nom: "GET /api/rapports/status?status=0",
    herite: `/api/rapports/status?status=0&userId=${cible._id}`,
    jeton: "/api/rapports/status?status=0",
  },
  {
    nom: "GET /api/rapports/status?status=7",
    herite: `/api/rapports/status?status=7&userId=${cible._id}`,
    jeton: "/api/rapports/status?status=7",
  },
  {
    nom: "GET /api/rapports/status/facets?status=0",
    herite: `/api/rapports/status/facets?status=0&userId=${cible._id}`,
    jeton: "/api/rapports/status/facets?status=0",
  },
  {
    nom: "GET /api/reserves/facets",
    herite: `/api/reserves/facets?id=${cible._id}&role=${encodeURIComponent(cible.role)}`,
    jeton: "/api/reserves/facets",
  },
];

let ecarts = 0;

for (const scenario of scenarios) {
  const herite = await get(scenario.herite);
  const avecJeton = await get(scenario.jeton, { token });
  const identique = herite.fingerprint === avecJeton.fingerprint;

  if (!identique) {
    ecarts += 1;
  }

  console.log(
    `${identique ? "IDENTIQUE" : "ÉCART    "}  ${scenario.nom}\n` +
      `            appel hérité : statut ${herite.status}, ${herite.bytes} octets, empreinte ${herite.fingerprint}\n` +
      `            clé de session : statut ${avecJeton.status}, ${avecJeton.bytes} octets, empreinte ${avecJeton.fingerprint}`,
  );
}

await mongoose.disconnect();
server.close();

console.log(`\nBilan : ${scenarios.length - ecarts}/${scenarios.length} scénarios identiques.`);
process.exit(ecarts > 0 ? 1 : 0);
