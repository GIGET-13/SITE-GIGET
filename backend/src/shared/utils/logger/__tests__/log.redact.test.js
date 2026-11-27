import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixturePath = path.join(__dirname, "log.redact.fixture.mjs");
const SECRET = "s3cret-redact-fixture-value";

/** Remonte jusqu'à la racine du backend (là où vit `package.json`). */
function findBackendRoot(startDirectory) {
  let current = startDirectory;

  while (!fs.existsSync(path.join(current, "package.json"))) {
    const parent = path.dirname(current);
    assert.notEqual(parent, current, "racine du backend introuvable");
    current = parent;
  }

  return current;
}

const backendRoot = findBackendRoot(__dirname);

/**
 * Lance la fixture dans un processus séparé et retourne ses journaux : une
 * erreur contrôlée est provoquée par une vraie requête HTTP, et le logger écrit
 * sur la sortie standard comme le service Windows dans son fichier de journal.
 */
function runFixture() {
  const result = spawnSync(process.execPath, [fixturePath], {
    cwd: backendRoot,
    encoding: "utf8",
    env: { ...process.env, NODE_ENV: "production", LOG_REDACT_FIXTURE_SECRET: SECRET },
  });

  return { stderr: result.stderr, status: result.status, stdout: result.stdout };
}

test("une erreur journalisée ne contient aucune valeur sensible", () => {
  const { status, stdout, stderr } = runFixture();

  assert.equal(status, 0, `la fixture a échoué : ${stderr}`);

  // La requête a bien produit un journal d'erreur exploitable...
  assert.match(stdout, /"level":50/);
  assert.match(stdout, /Erreur serveur sur POST \/utilisateurs/);

  // ...et aucune valeur sensible n'y figure, ni à plat ni imbriquée.
  assert.ok(
    !stdout.includes(SECRET),
    `valeur sensible en clair dans les journaux : ${stdout.replaceAll(SECRET, "<secret>")}`,
  );
  assert.match(stdout, /"password":"\[REDACTED\]"/);
  assert.match(stdout, /"refreshToken":"\[REDACTED\]"/);
  assert.match(stdout, /"token":"\[REDACTED\]"/);
  assert.match(stdout, /"authorization":"\[REDACTED\]"/);
  assert.match(stdout, /"cookie":"\[REDACTED\]"/);
});

test("les journaux utiles restent lisibles", () => {
  const { status, stdout, stderr } = runFixture();

  assert.equal(status, 0, `la fixture a échoué : ${stderr}`);
  assert.match(stdout, /Échec de création d'utilisateur/);
  assert.match(stdout, /utilisateur-visible/);
});
