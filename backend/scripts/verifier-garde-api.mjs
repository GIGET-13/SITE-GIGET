#!/usr/bin/env node
/**
 * Vérification de la garde d'authentification de l'API (`/api/*`) — T-03 / T-13.
 *
 * Le script monte l'application réelle (`createApp`) sur une base MongoDB de
 * test dédiée, puis exerce la garde en HTTP : exceptions publiques, refus sans
 * jeton, refus d'un jeton invalide, priorité de l'identité du jeton sur les
 * paramètres client, et les quatre routes d'exploitation Réserves (T-13).
 *
 * Usage (depuis giget/backend) :
 *   node scripts/verifier-garde-api.mjs --mode=enforce
 *   node scripts/verifier-garde-api.mjs --mode=compat
 *
 * Aucune donnée réelle n'est lue ou écrite : la base `giget-auth-test` est
 * créée puis supprimée, et les chemins statiques pointent vers un dossier de
 * travail temporaire. Ne jamais lancer ce script contre la base `giget`.
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const TEST_DB_URI = "mongodb://127.0.0.1:27017/giget-auth-test";
const ACCESS_SECRET = "secret-de-test-garde-api-access";
const REFRESH_SECRET = "secret-de-test-garde-api-refresh";

const argv = process.argv.slice(2);
const modeArg = argv.find((value) => value.startsWith("--mode="))?.split("=")[1];
const MODE = modeArg === "compat" ? "compat" : "enforce";
const IS_PROBE = argv.includes("--probe-invalid-mode");

const scriptPath = fileURLToPath(import.meta.url);

// ---------------------------------------------------------------------------
// Sonde : une valeur AUTH_API_MODE inconnue doit faire échouer le démarrage.
// Exécutée dans un processus enfant (la configuration est lue à l'import).
// ---------------------------------------------------------------------------
if (IS_PROBE) {
  process.env.AUTH_API_MODE = "valeur-inconnue";
  process.env.MONGO_URI = TEST_DB_URI;
  process.env.JWT_TOKEN = ACCESS_SECRET;
  process.env.REFRESH_TOKEN_SECRET = REFRESH_SECRET;
  process.env.SSO_SHARED_SECRET = "secret-de-test-garde-api-sso";

  const { validateEnv } = await import("../src/config/env/validateEnv.js");

  try {
    validateEnv();
    console.log("PROBE_RESULT=no-error");
  } catch (error) {
    console.log(`PROBE_RESULT=error:${error.message}`);
  }

  process.exit(0);
}

const scratchDir = mkdtempSync(path.join(tmpdir(), "garde-api-"));
process.env.NODE_ENV = "test";
process.env.APP_ENV = "test";
process.env.AUTH_API_MODE = MODE;
process.env.MONGO_URI = TEST_DB_URI;
process.env.JWT_TOKEN = ACCESS_SECRET;
process.env.REFRESH_TOKEN_SECRET = REFRESH_SECRET;
process.env.SSO_SHARED_SECRET = "secret-de-test-garde-api-sso";
process.env.STATIC_IMAGES_DIR = scratchDir;
process.env.STATIC_DOCUMENTS_DIR = scratchDir;
process.env.RAPPORTS_AA_SITE_SOURCE_DIR = scratchDir;
process.env.USERS_PASSWORDS_XLSX_PATH = path.join(scratchDir, "mots-de-passe-test.xlsx");

const mongoose = (await import("mongoose")).default;
const { createApp } = await import("../src/app/createApp.js");
const { API_AUTH_MODES, isApiAuthException, parseApiAuthMode } = await import(
  "../src/features/users/config/api-auth.config.js"
);
const {
  AUTH_REQUIRED_MESSAGE,
  INVALID_SESSION_MESSAGE,
  SESSION_NOT_FOUND_MESSAGE,
  resolveRequestIdentity,
} = await import("../src/features/users/auth/middlewares/apiAuth.middleware.js");
const { signAccessToken, signRefreshToken } = await import(
  "../src/features/users/auth/services/tokens/jwt.service.js"
);
const { UserModel } = await import("../src/features/users/models/user.model.js");

const results = [];

function record(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
}

async function check(name, run) {
  try {
    const detail = await run();
    record(name, true, detail);
  } catch (error) {
    record(name, false, error.message);
  }
}

function expectStatus(response, expected, label) {
  if (response.status !== expected) {
    throw new Error(`${label}: statut ${response.status} attendu ${expected}`);
  }
}

async function callHttp(base, method, urlPath, { token, body, headers } = {}) {
  const response = await fetch(`${base}${urlPath}`, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(headers || {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(5000),
  });

  const text = await response.text();
  let parsed = null;

  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = null;
  }

  return { status: response.status, body: parsed, raw: text, headers: response.headers };
}

// ---------------------------------------------------------------------------
// Jeu de données de test
// ---------------------------------------------------------------------------
await mongoose.connect(TEST_DB_URI, { serverSelectionTimeoutMS: 5000 }).catch((error) => {
  console.error(`\nMongoDB indisponible sur ${TEST_DB_URI} : ${error.message}`);
  process.exit(2);
});

await mongoose.connection.dropDatabase();

const [administrateur, prestataire, compteViaedomoSeul] = await Promise.all([
  UserModel.create({
    username: "verif-administrateur",
    emails: ["verif-administrateur@example.test"],
    password: "mot-de-passe-verif-1",
    role: "Administrateur",
  }),
  UserModel.create({
    username: "verif-prestataire",
    emails: ["verif-prestataire@example.test"],
    password: "mot-de-passe-verif-2",
    role: "Prestataire",
  }),
  UserModel.create({
    username: "TEMP-verif-viaedomo",
    emails: ["verif-viaedomo@example.test"],
    password: "mot-de-passe-verif-3",
    role: "VIAEDOMO_ONLY",
  }),
]);

const tokenAdministrateur = signAccessToken(administrateur);
const tokenPrestataire = signAccessToken(prestataire);
const tokenViaedomoSeul = signAccessToken(compteViaedomoSeul);
const tokenRafraichissement = signRefreshToken(administrateur);
const tokenUtilisateurInexistant = signAccessToken({
  _id: new mongoose.Types.ObjectId(),
  username: "fantome",
  role: "Administrateur",
});

const app = createApp({
  environment: "test",
  enableHelmet: false,
  corsOptions: null,
  bodyLimitMb: 2,
  staticPaths: { imagesDir: scratchDir, documentsDir: scratchDir },
});

const server = await new Promise((resolve) => {
  const instance = app.listen(0, "127.0.0.1", () => resolve(instance));
});
const base = `http://127.0.0.1:${server.address().port}`;

console.log(`\n[garde API] mode=${MODE} — application réelle sur ${base}\n`);

// ---------------------------------------------------------------------------
// Exceptions publiques et routes hors préfixe (les deux modes)
// ---------------------------------------------------------------------------
await check("POST /api/auth/login sans jeton atteint le contrôleur (400, pas 401)", async () => {
  const response = await callHttp(base, "POST", "/api/auth/login", { body: {} });
  expectStatus(response, 400, "login");

  if (response.body?.message === AUTH_REQUIRED_MESSAGE) {
    throw new Error("le refus de la garde a été renvoyé au lieu de la validation du contrôleur");
  }

  return `statut ${response.status}, message « ${response.body?.message} »`;
});

await check("POST /api/auth/refresh sans jeton atteint le contrôleur (400, pas 401)", async () => {
  const response = await callHttp(base, "POST", "/api/auth/refresh", { body: {} });
  expectStatus(response, 400, "refresh");
  return `statut ${response.status}, message « ${response.body?.message} »`;
});

await check("POST /api/contact/send sans jeton n'est pas refusé par la garde", async () => {
  const response = await callHttp(base, "POST", "/api/contact/send", { body: {} });

  if (response.status === 401) {
    throw new Error("la garde a refusé le formulaire public");
  }

  return `statut ${response.status}`;
});

await check("GET /health et GET /api/health restent publics, même forme de réponse", async () => {
  const historique = await callHttp(base, "GET", "/health");
  const canonique = await callHttp(base, "GET", "/api/health");
  expectStatus(historique, 200, "health");
  expectStatus(canonique, 200, "api/health");

  for (const [label, response] of [
    ["/health", historique],
    ["/api/health", canonique],
  ]) {
    const data = response.body?.data;

    if (
      response.body?.success !== true ||
      data?.service !== "giget-backend" ||
      data?.status !== "ok" ||
      typeof data?.environment !== "string" ||
      Number.isNaN(Date.parse(data?.timestamp || ""))
    ) {
      throw new Error(`${label} : forme inattendue ${JSON.stringify(response.body)}`);
    }
  }

  return "200 sur les deux adresses — { success, data.{service,environment,status,timestamp} }";
});

await check("POST /api/auth/sso/start sans jeton est refusé (route protégée)", async () => {
  const response = await callHttp(base, "POST", "/api/auth/sso/start", { body: {} });
  expectStatus(response, 401, "sso/start");
  return `statut ${response.status}, message « ${response.body?.message} »`;
});

// ---------------------------------------------------------------------------
// Jeton invalide : jamais de repli sur l'identité déclarée par le client
// ---------------------------------------------------------------------------
await check("jeton illisible refusé en 401 (aucun repli sur ?userId=)", async () => {
  const response = await callHttp(base, "GET", `/api/rapports/status?userId=${prestataire._id}`, {
    token: "jeton-illisible",
  });
  expectStatus(response, 401, "rapports/status");
  return `statut ${response.status}, message « ${response.body?.message} »`;
});

await check("jeton de rafraîchissement refusé comme jeton d'accès (401)", async () => {
  const response = await callHttp(base, "GET", "/api/rapports/status", {
    token: tokenRafraichissement,
  });
  expectStatus(response, 401, "rapports/status");
  return `statut ${response.status}, message « ${response.body?.message} »`;
});

await check("jeton valide d'un compte supprimé refusé en 401", async () => {
  const response = await callHttp(base, "GET", "/api/rapports/status", {
    token: tokenUtilisateurInexistant,
  });
  expectStatus(response, 401, "rapports/status");

  if (response.body?.message !== SESSION_NOT_FOUND_MESSAGE) {
    throw new Error(`message inattendu « ${response.body?.message} »`);
  }

  return `statut ${response.status}, message « ${response.body.message} »`;
});

// ---------------------------------------------------------------------------
// Jeton valide accepté (les deux modes)
// ---------------------------------------------------------------------------
await check("jeton d'accès valide accepté sur /api/rapports/status (200)", async () => {
  const response = await callHttp(base, "GET", "/api/rapports/status?status=0", {
    token: tokenAdministrateur,
  });
  expectStatus(response, 200, "rapports/status");
  return `statut ${response.status}`;
});

await check("jeton d'accès valide accepté sur /api/reserves/query (200)", async () => {
  const response = await callHttp(base, "POST", "/api/reserves/query", {
    token: tokenPrestataire,
    body: { view: "visites", page: 1, limit: 5 },
  });
  expectStatus(response, 200, "reserves/query");
  return `statut ${response.status}, success=${response.body?.success}`;
});

await check(
  "rôle sans accès aux réserves refusé (403 via le jeton, sans paramètre client)",
  async () => {
    const response = await callHttp(base, "POST", "/api/reserves/query", {
      token: tokenViaedomoSeul,
      // Paramètres client volontairement contradictoires : s'ils étaient crus,
      // la réponse serait 200. Seul le rôle du jeton doit décider.
      body: {
        view: "visites",
        page: 1,
        limit: 5,
        id: String(prestataire._id),
        role: "Prestataire",
      },
    });
    expectStatus(response, 403, "reserves/query");
    return `statut ${response.status}, message « ${response.body?.message} »`;
  },
);

await check("OPTIONS (préflight CORS) n'est pas refusé par la garde", async () => {
  const response = await callHttp(base, "OPTIONS", "/api/rapports/status");

  if (response.status === 401) {
    throw new Error("le préflight a été refusé");
  }

  return `statut ${response.status}`;
});

// ---------------------------------------------------------------------------
// Helpers : identité et exceptions (comportement déterministe, sans HTTP)
// ---------------------------------------------------------------------------
await check(
  "resolveRequestIdentity : l'identité du jeton prime sur les paramètres client",
  async () => {
    const identity = resolveRequestIdentity({
      user: { _id: administrateur._id, role: "Administrateur", username: "verif-administrateur" },
      body: { userId: String(prestataire._id), role: "Prestataire" },
      query: { userId: String(prestataire._id) },
      method: "GET",
      originalUrl: "/api/rapports/status",
    });

    if (identity.source !== "token") {
      throw new Error(`source ${identity.source}`);
    }

    if (identity.userId !== String(administrateur._id)) {
      throw new Error(`userId ${identity.userId}`);
    }

    if (identity.role !== "Administrateur") {
      throw new Error(`role ${identity.role}`);
    }

    return `source ${identity.source}, userId=${identity.userId}, role=${identity.role}`;
  },
);

await check(
  "isApiAuthException : méthode exacte, barre finale tolérée, casse stricte",
  async () => {
    if (!isApiAuthException("POST", "/api/auth/login")) {
      throw new Error("POST /api/auth/login devrait être une exception");
    }

    if (!isApiAuthException("POST", "/api/auth/login/")) {
      throw new Error("POST /api/auth/login/ (barre finale) devrait être la même exception");
    }

    if (isApiAuthException("GET", "/api/auth/login")) {
      throw new Error("GET /api/auth/login ne doit pas être exempté");
    }

    if (isApiAuthException("POST", "/api/CONTACT/SEND")) {
      throw new Error("la casse ne doit pas créer d'exception");
    }

    if (isApiAuthException("POST", "/api/rapports/status")) {
      throw new Error("/api/rapports/status ne doit pas être exempté");
    }

    return "4 contrôles conformes";
  },
);

await check("parseApiAuthMode : valeurs acceptées et valeur inconnue rejetée", async () => {
  if (parseApiAuthMode("enforce") !== "enforce" || parseApiAuthMode(" COMPAT ") !== "compat") {
    throw new Error("valeurs connues mal lues");
  }

  if (parseApiAuthMode("valeur-inconnue") !== null || parseApiAuthMode("") !== null) {
    throw new Error("valeur inconnue mal rejetée");
  }

  return "enforce / compat lus, valeur inconnue → null";
});

await check("une valeur AUTH_API_MODE inconnue fait échouer le démarrage", async () => {
  const probe = spawnSync(process.execPath, [scriptPath, "--probe-invalid-mode"], {
    encoding: "utf8",
    timeout: 30000,
  });
  const output = `${probe.stdout || ""}${probe.stderr || ""}`;

  if (!output.includes("PROBE_RESULT=error:AUTH_API_MODE invalide")) {
    throw new Error(`sonde inattendue: ${output.trim().split("\n").pop()}`);
  }

  return "validateEnv refuse le démarrage";
});

// ---------------------------------------------------------------------------
// Cas propres au mode enforce (état cible)
// ---------------------------------------------------------------------------
if (MODE === API_AUTH_MODES.ENFORCE) {
  const sansJeton = [
    ["GET", "/api/rapports/status"],
    ["GET", "/api/rapports/status/"],
    ["GET", "/api/users"],
    ["GET", "/api/users/emails"],
    ["GET", "/api/users/all_emails"],
    ["GET", "/api/emails"],
    ["GET", "/api/templates/emails"],
    ["GET", "/api/reserves/facets?id=000000000000000000000000&role=Prestataire"],
    ["GET", "/api/reserves/extraction"],
    ["GET", "/api/reserves/extract_reserve"],
    ["POST", "/api/reserves/by-prestataire"],
    ["PUT", "/api/reserves/000000000000000000000000"],
    ["POST", "/api/reserves/upload-photo"],
    ["GET", "/api/rapports/000000000000000000000000/file"],
    ["GET", "/api/rapports/base64"],
    ["POST", "/api/rapports/000000000000000000000000/status"],
    ["POST", "/api/rapports/change-status"],
    ["POST", "/api/rapports/000000000000000000000000/relance"],
    ["POST", "/api/rapports/change-relance"],
    ["POST", "/api/rapports/000000000000000000000000/relance/send"],
    ["POST", "/api/rapports/send-relance"],
    ["DELETE", "/api/rapports/000000000000000000000000"],
    ["DELETE", "/api/rapports/delete/000000000000000000000000"],
    ["PUT", "/api/users/000000000000000000000000"],
    ["POST", "/api/users/edit"],
    ["DELETE", "/api/users/000000000000000000000000"],
    ["POST", "/api/users/delete"],
  ];

  for (const [method, urlPath] of sansJeton) {
    await check(`${method} ${urlPath} sans jeton → 401`, async () => {
      const response = await callHttp(base, method, urlPath, {
        body: method === "POST" ? {} : undefined,
      });
      expectStatus(response, 401, urlPath);

      if (response.body?.message !== AUTH_REQUIRED_MESSAGE) {
        throw new Error(`message inattendu « ${response.body?.message} »`);
      }

      return `statut ${response.status}, message « ${response.body.message} »`;
    });
  }

  await check(
    "T-13 : les 4 routes d'exploitation Réserves restent fonctionnelles avec un jeton",
    async () => {
      const extract = await callHttp(base, "GET", "/api/reserves/extraction", {
        token: tokenAdministrateur,
      });

      if (extract.status === 401) {
        throw new Error("extraction refusée malgré un jeton valide");
      }

      const byPrestataire = await callHttp(base, "POST", "/api/reserves/by-prestataire", {
        token: tokenAdministrateur,
        body: { id: String(prestataire._id) },
      });
      expectStatus(byPrestataire, 200, "by-prestataire");

      const uploadPhoto = await callHttp(base, "POST", "/api/reserves/upload-photo", {
        token: tokenAdministrateur,
        body: {},
      });

      if (uploadPhoto.status === 401) {
        throw new Error("upload-photo refusé malgré un jeton valide");
      }

      const updateReserve = await callHttp(base, "PUT", "/api/reserves/000000000000000000000000", {
        token: tokenAdministrateur,
        body: {},
      });

      if (updateReserve.status === 401) {
        throw new Error("PUT /api/reserves/:id refusé malgré un jeton valide");
      }

      return `extraction=${extract.status}, by-prestataire=${byPrestataire.status}, upload-photo=${uploadPhoto.status}, put=${updateReserve.status}`;
    },
  );

  // -------------------------------------------------------------------------
  // T-37 — adresses normalisées : contrôleurs atteints, alias dépréciés
  // -------------------------------------------------------------------------
  await check(
    "T-37 : /api/users/emails (canonique) et /api/users/all_emails (alias) servent la même liste",
    async () => {
      const canonique = await callHttp(base, "GET", "/api/users/emails", {
        token: tokenAdministrateur,
      });
      expectStatus(canonique, 200, "GET /api/users/emails");

      const alias = await callHttp(base, "GET", "/api/users/all_emails", {
        token: tokenAdministrateur,
      });
      expectStatus(alias, 200, "GET /api/users/all_emails");

      if (JSON.stringify(canonique.body) !== JSON.stringify(alias.body)) {
        throw new Error("les deux adresses ne renvoient pas le même contenu");
      }

      if (alias.headers?.get("deprecation") !== "true") {
        throw new Error("alias /api/users/all_emails : en-tête Deprecation absent");
      }

      return `200 sur les deux adresses, ${Object.keys(canonique.body || {}).length} rôle(s)`;
    },
  );

  await check(
    "T-37 : /api/users/:id et /api/users/edit exigent une requête multipart",
    async () => {
      const id = String(new mongoose.Types.ObjectId());

      const canonique = await callHttp(base, "PUT", `/api/users/${id}`, {
        token: tokenAdministrateur,
        body: { role: "Prestataire" },
      });
      expectStatus(canonique, 400, "PUT /api/users/:id");

      const alias = await callHttp(base, "POST", "/api/users/edit", {
        token: tokenAdministrateur,
        body: { _id: id, role: "Prestataire" },
      });
      expectStatus(alias, 400, "POST /api/users/edit");

      if (alias.headers?.get("deprecation") !== "true") {
        throw new Error("alias /api/users/edit : en-tête Deprecation absent");
      }

      return `400 « ${canonique.body?.error} » sur les deux adresses (contrôle avant le contrôleur)`;
    },
  );

  await check(
    "T-37 : suppression d'un utilisateur par l'adresse canonique puis par l'alias",
    async () => {
      const canonique = await UserModel.create({
        username: "verif-suppression-canonique",
        emails: ["verif-suppression-canonique@example.test"],
        password: "mot-de-passe-verif-4",
        role: "Prestataire",
      });

      const reponseCanonique = await callHttp(base, "DELETE", `/api/users/${canonique._id}`, {
        token: tokenAdministrateur,
      });
      expectStatus(reponseCanonique, 200, "DELETE /api/users/:id");

      if (await UserModel.findById(canonique._id)) {
        throw new Error("l'utilisateur existe encore après la suppression canonique");
      }

      const alias = await UserModel.create({
        username: "verif-suppression-alias",
        emails: ["verif-suppression-alias@example.test"],
        password: "mot-de-passe-verif-5",
        role: "Prestataire",
      });

      const reponseAlias = await callHttp(base, "POST", "/api/users/delete", {
        token: tokenAdministrateur,
        body: { _id: String(alias._id) },
      });
      expectStatus(reponseAlias, 200, "POST /api/users/delete");

      if (await UserModel.findById(alias._id)) {
        throw new Error("l'utilisateur existe encore après la suppression par l'alias");
      }

      if (reponseAlias.headers?.get("deprecation") !== "true") {
        throw new Error("alias /api/users/delete : en-tête Deprecation absent");
      }

      return `canonique=${reponseCanonique.status}, alias=${reponseAlias.status}, utilisateurs bien supprimés`;
    },
  );

  await check("T-37 : les adresses canoniques des rapports atteignent le contrôleur", async () => {
    const id = String(new mongoose.Types.ObjectId());
    const appels = [
      ["GET", `/api/rapports/${id}/file`, undefined],
      ["POST", `/api/rapports/${id}/status`, { status: 1 }],
      ["POST", `/api/rapports/${id}/relance`, { date_relance_email: null }],
      ["POST", `/api/rapports/${id}/relance/send`, undefined],
      ["DELETE", `/api/rapports/${id}`, undefined],
    ];

    for (const [method, urlPath, body] of appels) {
      const response = await callHttp(base, method, urlPath, {
        token: tokenAdministrateur,
        body,
      });

      if (
        response.status !== 404 ||
        (response.body?.success === undefined && response.body?.error === undefined)
      ) {
        throw new Error(
          `${method} ${urlPath} : statut ${response.status}, corps ${JSON.stringify(response.body)}`,
        );
      }
    }

    return "5 adresses canoniques : rapport inexistant → 404 du contrôleur (ni 401, ni 404 global)";
  });

  await check(
    "T-37 : les alias des rapports atteignent le même contrôleur et portent Deprecation",
    async () => {
      const id = String(new mongoose.Types.ObjectId());
      const appels = [
        ["GET", `/api/rapports/base64?id=${id}`, undefined],
        ["POST", "/api/rapports/change-status", { _id: id, status: 1 }],
        ["POST", "/api/rapports/change-relance", { _id: id, date_relance_email: null }],
        ["POST", "/api/rapports/send-relance", { rapportId: id }],
        ["DELETE", `/api/rapports/delete/${id}`, undefined],
      ];

      for (const [method, urlPath, body] of appels) {
        const response = await callHttp(base, method, urlPath, {
          token: tokenAdministrateur,
          body,
        });

        if (
          response.status !== 404 ||
          (response.body?.success === undefined && response.body?.error === undefined)
        ) {
          throw new Error(
            `${method} ${urlPath} : statut ${response.status}, corps ${JSON.stringify(response.body)}`,
          );
        }

        if (response.headers?.get("deprecation") !== "true") {
          throw new Error(`${method} ${urlPath} : en-tête Deprecation absent`);
        }
      }

      return "5 alias : 404 du même contrôleur + Deprecation: true";
    },
  );

  await check(
    "T-37 : /api/reserves/extraction (canonique) et /api/reserves/extract_reserve (alias)",
    async () => {
      const canonique = await callHttp(base, "GET", "/api/reserves/extraction", {
        token: tokenAdministrateur,
      });
      expectStatus(canonique, 404, "GET /api/reserves/extraction");

      const alias = await callHttp(base, "GET", "/api/reserves/extract_reserve", {
        token: tokenAdministrateur,
      });
      expectStatus(alias, 404, "GET /api/reserves/extract_reserve");

      if (alias.headers?.get("deprecation") !== "true") {
        throw new Error("alias /api/reserves/extract_reserve : en-tête Deprecation absent");
      }

      return `404 « ${canonique.body?.message} » sur les deux adresses (aucun classeur dans la base de test)`;
    },
  );

  await check(
    "resolveRequestIdentity en enforce : l'identité déclarée par le client n'est plus utilisée",
    async () => {
      const identity = resolveRequestIdentity({
        body: { id: String(prestataire._id), role: "Administrateur" },
        query: {},
        method: "POST",
        originalUrl: "/api/reserves/query",
      });

      if (identity.source !== "none" || identity.userId !== null) {
        throw new Error(`source ${identity.source}, userId ${identity.userId}`);
      }

      return "source none (aucune identité client retenue)";
    },
  );
}

// ---------------------------------------------------------------------------
// Cas propres au mode compat (période de compatibilité)
// ---------------------------------------------------------------------------
if (MODE === API_AUTH_MODES.COMPAT) {
  await check(
    "compat : appel sans jeton sur /api/rapports/status toujours servi (200)",
    async () => {
      const response = await callHttp(
        base,
        "GET",
        `/api/rapports/status?status=0&userId=${prestataire._id}`,
      );
      expectStatus(response, 200, "rapports/status");
      return `statut ${response.status}`;
    },
  );

  await check(
    "compat : appel sans jeton sur /api/reserves/facets toujours servi (200)",
    async () => {
      const response = await callHttp(
        base,
        "GET",
        `/api/reserves/facets?id=${prestataire._id}&role=Prestataire`,
      );
      expectStatus(response, 200, "reserves/facets");
      return `statut ${response.status}`;
    },
  );

  await check(
    "compat : sans rôle ni identité, la réponse d'origine est conservée (403)",
    async () => {
      const response = await callHttp(base, "GET", "/api/reserves/facets");
      expectStatus(response, 403, "reserves/facets");
      return `statut ${response.status}, message « ${response.body?.message} »`;
    },
  );

  await check("compat : rôle valide sans identité, réponse d'origine conservée (400)", async () => {
    const response = await callHttp(base, "GET", "/api/reserves/facets?role=Prestataire");
    expectStatus(response, 400, "reserves/facets");
    return `statut ${response.status}, message « ${response.body?.message} »`;
  });

  await check(
    "compat : resolveRequestIdentity lit l'identité client mais la marque legacy-compat",
    async () => {
      const identity = resolveRequestIdentity({
        body: { id: String(prestataire._id), role: "Prestataire" },
        query: {},
        method: "POST",
        originalUrl: "/api/reserves/query",
      });

      if (identity.source !== "legacy-compat") {
        throw new Error(`source ${identity.source}`);
      }

      if (identity.userId !== String(prestataire._id) || identity.role !== "Prestataire") {
        throw new Error(`userId ${identity.userId}, role ${identity.role}`);
      }

      return "source legacy-compat, valeurs client reprises";
    },
  );

  await check("compat : un jeton invalide reste refusé (pas de repli silencieux)", async () => {
    const response = await callHttp(
      base,
      "GET",
      `/api/rapports/status?userId=${administrateur._id}`,
      { token: "jeton-illisible" },
    );
    expectStatus(response, 401, "rapports/status");

    if (response.body?.message !== INVALID_SESSION_MESSAGE) {
      throw new Error(`message inattendu « ${response.body?.message} »`);
    }

    return `statut ${response.status}, message « ${response.body.message} »`;
  });
}

// ---------------------------------------------------------------------------
// Bilan
// ---------------------------------------------------------------------------
const passed = results.filter((entry) => entry.ok).length;
const failed = results.length - passed;

console.log(`\n[garde API] mode=${MODE} — ${passed}/${results.length} contrôles conformes`);

if (failed > 0) {
  console.log("\nÉchecs :");
  for (const entry of results.filter((item) => !item.ok)) {
    console.log(`  - ${entry.name} — ${entry.detail}`);
  }
}

await mongoose.connection.dropDatabase();
await mongoose.disconnect();
server.close();
rmSync(scratchDir, { recursive: true, force: true });

process.exit(failed > 0 ? 1 : 0);
