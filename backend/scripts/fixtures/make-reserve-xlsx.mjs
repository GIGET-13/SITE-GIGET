/**
 * Génère des classeurs conformes à ceux produits par AA SITE et, en option,
 * les rapports correspondants en base — indispensable pour valider le
 * pré-remplissage et l'ETL sur une copie dont le dossier `documents/` est vide.
 *
 * Aucune catégorie n'est privilégiée : `--all` génère un fixture VD ASCENSEUR
 * **et** un fixture VD PAG (noms distincts), et `--category=<...>` accepte
 * n'importe quelle catégorie (le nom du rapport est alors dérivé de la
 * catégorie, sauf si `--name` est fourni).
 *
 * Le classeur contient par défaut **deux lignes hors périmètre** (une autre
 * résidence en colonne F, une autre localisation en colonne K) : elles doivent
 * être ignorées par l'extraction, qui ne conserve que les lignes dont la
 * colonne F vaut la `residency` du rapport et la colonne K sa `localisation`.
 * `--clean` génère un classeur ne contenant que le périmètre.
 *
 * Usage :
 *   node scripts/fixtures/make-reserve-xlsx.mjs [--all]
 *   node scripts/fixtures/make-reserve-xlsx.mjs --category="VD PAG"
 *   node scripts/fixtures/make-reserve-xlsx.mjs --residency="MA RESIDENCE" --localisation="BATIMENT B"
 *   node scripts/fixtures/make-reserve-xlsx.mjs --clean            # sans lignes hors périmètre
 *   node scripts/fixtures/make-reserve-xlsx.mjs --adherent=<username> [--no-rapport] [--empty]
 */
import path from "node:path";
import mongoose from "mongoose";
import XLSX from "xlsx";
import { config } from "#config/env/env.config";
import { UserModel } from "#features/users/models/user.model";
import { RapportsModel } from "#shared/models/rapport.model";
import {
  ensureDirExists,
  resolveStoredRapportDirectory,
} from "#shared/services/rapportPaths.service";

const HEADERS = [
  "Type de DIAG",
  "Exercice",
  "date visite",
  "Nom prestataire",
  "bailleur",
  "Désignation",
  "Adresse",
  "Suite adresse",
  "Ville",
  "C.P.",
  "Désignation",
  "N° installation",
  "Dû au titre du contrat",
  "travaux à la charge du propriétaire",
  "réserve levée le",
  "Priorité",
  "Echeance",
  "Devis émis le",
  "N° de devis",
  "montant HT",
  "idrapport",
  "idonglets",
  "idlignerapp",
];

const RAPPORT_NAME = "FX01012025-FIXTURE-VD AE-RESIDENCE TEST-ASCENSEUR A";
const EXCEL_SERIAL_DATE = 46023; // 01/01/2026

/** Valeurs de périmètre écrites en colonne F (résidence) et K (localisation). */
const FIXTURE_RESIDENCY = "RESIDENCE TEST";
const FIXTURE_LOCALISATION = "ASCENSEUR A";

/** Index 0-based des colonnes de périmètre (F = 5, K = 10). */
const RESIDENCY_COLUMN_INDEX = 5;
const LOCALISATION_COLUMN_INDEX = 10;

/** Noms distincts : un `--all` ne doit jamais écraser un fixture par l'autre. */
const CATEGORY_FIXTURE_NAMES = {
  "VD ASCENSEUR": RAPPORT_NAME,
  "VD PAG": "FX01012025-FIXTURE-VD PG-RESIDENCE TEST-PAG A",
};

const DEFAULT_CATEGORIES = ["VD ASCENSEUR", "VD PAG"];

function readArgument(name) {
  const prefix = `--${name}=`;
  const found = process.argv.find((argument) => argument.startsWith(prefix));
  return found ? found.slice(prefix.length) : null;
}

/**
 * Construit les lignes du classeur.
 *
 * @param {{adherentName: string, prestataireName: string, residency: string, localisation: string, includeOutOfScope: boolean}} options
 * @returns {unknown[][]}
 */
function buildRows({ adherentName, prestataireName, residency, localisation, includeOutOfScope }) {
  // Index 5 = colonne F (résidence), index 10 = colonne K (localisation).
  const base = [
    "V D Visite Diagnostic",
    2026,
    EXCEL_SERIAL_DATE,
    prestataireName,
    adherentName,
    residency,
    "1 rue des Tests",
    "",
    "Marseille",
    "13008",
    localisation,
    "FX-0001",
  ];

  const rows = [
    HEADERS,
    // Réserve contrat dans le périmètre.
    [
      ...base,
      "Contrôler le bon fonctionnement du parachute",
      null,
      null,
      "P1",
      EXCEL_SERIAL_DATE + 30,
      null,
      null,
      null,
      99001,
      1,
      10,
    ],
    // Réserve propriétaire dans le périmètre.
    [
      ...base,
      null,
      "Éclairage de secours normalisé en machinerie",
      null,
      null,
      null,
      EXCEL_SERIAL_DATE + 5,
      "DEV-FIXTURE-001",
      1250,
      99001,
      1,
      11,
    ],
  ];

  if (includeOutOfScope) {
    // Colonne F différente → autre résidence : à ignorer.
    const otherResidency = [...base];
    otherResidency[RESIDENCY_COLUMN_INDEX] = `${residency} AUTRE`;
    rows.push([
      ...otherResidency,
      "Réserve d'une AUTRE résidence (à ignorer)",
      null,
      null,
      "P1",
      EXCEL_SERIAL_DATE + 30,
      null,
      null,
      null,
      99002,
      2,
      12,
    ]);

    // Colonne K différente → autre localisation : à ignorer.
    const otherLocalisation = [...base];
    otherLocalisation[LOCALISATION_COLUMN_INDEX] = `${localisation} B`;
    rows.push([
      ...otherLocalisation,
      "Réserve d'une AUTRE localisation (à ignorer)",
      null,
      null,
      "P1",
      EXCEL_SERIAL_DATE + 30,
      null,
      null,
      null,
      99003,
      2,
      13,
    ]);
  }

  return rows;
}

/**
 * Nom de rapport du fixture : imposé par `--name`, sinon celui de la catégorie,
 * sinon dérivé de la catégorie (le motif reste compatible avec le scan AA SITE).
 *
 * @param {string} category
 * @param {string|null} explicitName
 * @returns {string}
 */
function resolveRapportName(category, explicitName) {
  if (explicitName) {
    return explicitName;
  }

  if (CATEGORY_FIXTURE_NAMES[category]) {
    return CATEGORY_FIXTURE_NAMES[category];
  }

  const tag =
    category
      .replace(/[-\s]+/g, " ")
      .trim()
      .toUpperCase() || "SANS CATEGORIE";
  return `FX01012025-FIXTURE-${tag}-RESIDENCE TEST-APPAREIL A`;
}

/**
 * Écrit le classeur et crée/met à jour le rapport associé pour une catégorie.
 *
 * @param {{adherent: object, category: string, rapportName: string, prestataireName: string, residency: string, localisation: string, empty: boolean, includeOutOfScope: boolean, withRapport: boolean}} options
 */
async function createFixture({
  adherent,
  category,
  rapportName,
  prestataireName,
  residency,
  localisation,
  empty,
  includeOutOfScope,
  withRapport,
}) {
  const rows = empty
    ? [HEADERS]
    : buildRows({
        adherentName: adherent.username.toUpperCase(),
        prestataireName,
        residency,
        localisation,
        includeOutOfScope,
      });

  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "A");

  const directory = ensureDirExists(resolveStoredRapportDirectory("documents/attente-traitement"));
  const excelPath = path.join(directory, `${rapportName}.xlsx`);
  XLSX.writeFile(workbook, excelPath);
  console.log(`[${category}] Classeur de test écrit : ${excelPath}`);

  const expectedKept = empty ? 0 : 2;
  const expectedIgnored = empty || !includeOutOfScope ? 0 : 2;
  console.log(
    `[${category}] Périmètre : F="${residency}", K="${localisation}" -> attendu ${expectedKept} ligne(s) conservée(s), ${expectedIgnored} ignorée(s)`,
  );

  if (!withRapport) {
    return;
  }

  const existing = await RapportsModel.findOne({ name: rapportName });
  const payload = {
    name: rapportName,
    category,
    residency,
    localisation,
    status: 0,
    date: "01/01/2026",
    from: existing?.from ?? adherent._id,
    to: adherent._id,
    filepath: "documents/attente-traitement",
    extensions: [...new Set([...(existing?.extensions || []), "xlsx"])],
  };

  if (existing) {
    Object.assign(existing, payload);
    existing.prestataire = undefined;
    existing.reserveSyncStatus = "none";
    existing.reserveDetected = false;
    existing.reserveCheckedAt = undefined;
    await existing.save();
  } else {
    await new RapportsModel(payload).save();
  }

  console.log(
    `[${category}] Rapport de test prêt (adhérent ${adherent.username}) : ${rapportName}`,
  );
}

async function main() {
  const uri = config.mongodbUri || "mongodb://127.0.0.1:27017/giget";
  await mongoose.connect(uri);

  const requestedAdherent = readArgument("adherent");
  const adherent = requestedAdherent
    ? await UserModel.findOne({ username: requestedAdherent }).select("_id username").lean()
    : await UserModel.findOne({ role: "Adhérent" }).select("_id username").lean();

  if (!adherent) {
    console.error(
      "Aucun adhérent trouvé : lancez d'abord `npm run db:seed` ou passez --adherent=<username>.",
    );
    process.exitCode = 1;
    await mongoose.disconnect();
    return;
  }

  const prestataireName = readArgument("prestataire-name") || "FIXTURE PRESTATAIRE";
  const residency = readArgument("residency") || FIXTURE_RESIDENCY;
  const localisation = readArgument("localisation") || FIXTURE_LOCALISATION;
  const explicitName = readArgument("name");
  const explicitCategory = readArgument("category");
  const empty = process.argv.includes("--empty");
  const withRapport = !process.argv.includes("--no-rapport");
  const includeOutOfScope = !process.argv.includes("--clean");

  const categories = process.argv.includes("--all")
    ? DEFAULT_CATEGORIES
    : [explicitCategory || DEFAULT_CATEGORIES[0]];

  for (const category of categories) {
    await createFixture({
      adherent,
      category,
      // `--name` ne s'applique qu'à une catégorie explicite unique.
      rapportName: resolveRapportName(category, categories.length === 1 ? explicitName : null),
      prestataireName,
      residency,
      localisation,
      empty,
      includeOutOfScope,
      withRapport,
    });
  }

  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error("Échec de la génération du fixture :", error);
  await mongoose.disconnect().catch(() => {});
  process.exitCode = 1;
});
