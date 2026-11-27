import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import express from "express";
import { contactRoute } from "#features/contact/routes/contact.route";
import { usersRoute } from "#features/users/routes/users.route";
import { ApiError } from "#shared/errors/ApiError";
import { errorHandler } from "#shared/middlewares/errorHandler.middleware";
import { registerNotFoundHandler } from "../registerNotFoundHandler.js";

/**
 * Fige le contrat d'erreur unique GIGET (T-101).
 *
 * Les erreurs des gestionnaires centraux (404, 500, 501) sont écrites dans
 * l'enveloppe `{ success: false, error: { message, code?, details? } }` ; la
 * duplication legacy du champ racine `message` doit rester absente. Le frontend
 * lit ce contrat via `frontend/src/utils/api-error.js`.
 *
 * Lancement : `node --test src/app/routes/__tests__/error-contract.test.js`
 * depuis `giget/backend`.
 */

/** Monte une app minimale, l'écoute sur un port libre, exécute `run`, referme. */
async function withServer(buildApp, run) {
  const server = buildApp().listen(0, "127.0.0.1");
  await once(server, "listening");

  try {
    const { port } = server.address();
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

/** App minimale : deux routes fautives, les gestionnaires centraux, deux stubs 501. */
function buildApp() {
  const app = express();

  app.get("/boom", () => {
    throw new Error("détail interne qui ne doit pas fuiter");
  });
  app.get("/refus", () => {
    throw new ApiError(403, "Accès refusé", { userId: "u-1" }, "ACCES-403");
  });

  app.use("/api/contact", contactRoute);
  app.use("/api/users", usersRoute);
  app.use(errorHandler);
  registerNotFoundHandler(app);

  return app;
}

test("404 — enveloppe `error.message`, sans copie racine", async () => {
  await withServer(buildApp, async (base) => {
    const response = await fetch(`${base}/inconnue`);
    const body = await response.json();

    assert.equal(response.status, 404);
    assert.deepEqual(body, {
      success: false,
      error: { message: "Route not found: GET /inconnue" },
    });
    assert.equal(Object.hasOwn(body, "message"), false);
  });
});

test("500 — erreur non gérée convertie en enveloppe, sans fuite de détail", async () => {
  await withServer(buildApp, async (base) => {
    const response = await fetch(`${base}/boom`);
    const body = await response.json();

    assert.equal(response.status, 500);
    assert.deepEqual(body, {
      success: false,
      error: { message: "Erreur interne du serveur" },
    });
    assert.equal(JSON.stringify(body).includes("détail interne"), false);
    assert.equal(Object.hasOwn(body, "message"), false);
  });
});

test("ApiError — code et details vivent dans l'enveloppe", async () => {
  await withServer(buildApp, async (base) => {
    const response = await fetch(`${base}/refus`);
    const body = await response.json();

    assert.equal(response.status, 403);
    assert.deepEqual(body, {
      success: false,
      error: {
        message: "Accès refusé",
        code: "ACCES-403",
        details: { userId: "u-1" },
      },
    });
    assert.equal(Object.hasOwn(body, "message"), false);
  });
});

test("501 — les routeurs de transition répondent aussi en enveloppe", async () => {
  await withServer(buildApp, async (base) => {
    const contact = await fetch(`${base}/api/contact/chemin-inexistant`);
    assert.equal(contact.status, 501);
    assert.deepEqual(await contact.json(), {
      success: false,
      error: {
        message: "Feature 'contact' non encore totalement migrée dans backend-2.",
        details: { method: "GET", path: "/api/contact/chemin-inexistant" },
      },
    });

    const users = await fetch(`${base}/api/users/chemin-inexistant`);
    assert.equal(users.status, 501);
    assert.deepEqual(await users.json(), {
      success: false,
      error: {
        message: "Feature 'users' non encore migrée dans backend-2.",
        details: { method: "GET", path: "/api/users/chemin-inexistant" },
      },
    });
  });
});
