import assert from "node:assert/strict";
import test from "node:test";
import { getApiErrorMessage, readApiErrorMessage } from "../api-error.js";

/**
 * Fige le contrat d'erreur unique GIGET côté frontend (T-101) : le lecteur
 * unique accepte l'enveloppe des gestionnaires centraux
 * (`{ success: false, error: { message } }`), puis la forme courte des
 * contrôleurs (`{ success: false, message }`) — et ne fabrique jamais de texte.
 *
 * Lancement : `node --test src/utils/__tests__/api-error.test.js`
 * depuis `giget/frontend`.
 */

test("enveloppe des gestionnaires centraux (404, 500, 501)", () => {
  const error = {
    response: {
      data: { success: false, error: { message: "Route not found: GET /api/inconnue" } },
    },
  };

  assert.equal(getApiErrorMessage(error), "Route not found: GET /api/inconnue");
});

test("forme courte des contrôleurs de routes métier", () => {
  const error = { response: { data: { success: false, message: "Rapport non trouvé" } } };

  assert.equal(getApiErrorMessage(error), "Rapport non trouvé");
});

test("l'enveloppe est prioritaire quand les deux formes coexistent", () => {
  assert.equal(
    readApiErrorMessage({
      success: false,
      message: "message racine",
      error: { message: "message d'enveloppe" },
    }),
    "message d'enveloppe",
  );
});

test("aucun message lisible : null, jamais de texte inventé", () => {
  assert.equal(getApiErrorMessage(undefined), null);
  assert.equal(getApiErrorMessage({}), null);
  assert.equal(getApiErrorMessage({ response: { data: { success: false } } }), null);
  assert.equal(getApiErrorMessage({ response: { data: null } }), null);
  assert.equal(readApiErrorMessage({ error: { message: "   " } }), null);
  assert.equal(readApiErrorMessage({ message: "" }), null);
  assert.equal(readApiErrorMessage(null), null);
});
