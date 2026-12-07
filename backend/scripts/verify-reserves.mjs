/**
 * Vérifie le pré-remplissage des réserves des rapports porteurs d'un classeur
 * Excel.
 *
 * **Par défaut, TOUS les statuts sont traités** : rapports validés (1 et 3),
 * en attente (0), en attente de modification (7 et 8), etc. Aucun filtre de
 * statut ni de catégorie n'est appliqué.
 *
 * Sert de test de non-régression : le dépôt ne possède pas de framework de
 * test, ce script affiche pour chaque rapport l'onglet et la ligne d'en-tête
 * reconnus, le nombre de lignes conservées/ignorées et l'état de synchronisation.
 *
 * Usage :
 *   node --env-file=.env scripts/verify-reserves.mjs
 *   node --env-file=.env scripts/verify-reserves.mjs --limit=500
 *   node --env-file=.env scripts/verify-reserves.mjs --statuses=0,3      # restreint
 *   node --env-file=.env scripts/verify-reserves.mjs --summary-only      # pas de ligne par rapport
 *   node --env-file=.env scripts/verify-reserves.mjs --all               # inclut les rapports sans classeur
 *   node --env-file=.env scripts/verify-reserves.mjs --only="FX01012025-FIXTURE..."
 *   node --env-file=.env scripts/verify-reserves.mjs --write             # persiste l'état
 */
import mongoose from "mongoose";
import { config } from "#config/env/env.config";
import {
  extractReserveFromRapport,
  readRapportReserves,
} from "#features/reserves/services/extractReserveFromRapport.service";
import { buildReserveUserIndex } from "#features/reserves/services/reserveUserResolver.service";
import { RapportsModel } from "#shared/models/rapport.model";

const EXCEL_EXTENSIONS = ["xlsx", "xls", "xlsm", "xlsb"];

/** Libellés lisibles des statuts de rapport (repli : "statut N"). */
const STATUS_LABELS = {
  0: "0 en attente",
  1: "1 validé avec mail",
  2: "2",
  3: "3 validé sans mail",
  4: "4",
  5: "5",
  6: "6",
  7: "7 modifications consultant",
  8: "8 en attente de modification",
};

function statusLabel(status) {
  return STATUS_LABELS[status] ?? `statut ${status}`;
}

function readArgument(name) {
  const prefix = `--${name}=`;
  const found = process.argv.find((argument) => argument.startsWith(prefix));
  return found ? found.slice(prefix.length) : null;
}

async function main() {
  const write = process.argv.includes("--write");
  const limit = Number.parseInt(readArgument("limit") || "0", 10) || 0;
  const only = readArgument("only");
  const summaryOnly = process.argv.includes("--summary-only");
  // `--all` : inclut aussi les rapports sans classeur (PDF seul), purement
  // diagnostique — ils ne peuvent pas porter de réserves.
  const includeWithoutWorkbook = process.argv.includes("--all");
  // Par défaut : aucun filtre de statut → tous les rapports, y compris validés.
  // `--statuses=0,3` restreint ; `--statuses=` (vide) revient à « tous ».
  const statusesArgument = readArgument("statuses");
  const statuses = (statusesArgument || "")
    .split(",")
    .map((value) => Number.parseInt(value.trim(), 10))
    .filter(Number.isInteger);

  await mongoose.connect(config.mongodbUri || "mongodb://127.0.0.1:27017/giget");

  const query = {};

  if (!includeWithoutWorkbook) {
    query.extensions = { $in: EXCEL_EXTENSIONS };
  }

  if (statuses.length > 0) {
    query.status = { $in: statuses };
  }

  if (only) {
    query.$or = [{ name: only }, ...(mongoose.Types.ObjectId.isValid(only) ? [{ _id: only }] : [])];
  }

  const rapports = await RapportsModel.find(query)
    .sort({ status: 1, date: 1, _id: 1 })
    .limit(limit)
    .lean();
  const index = await buildReserveUserIndex();

  console.log(
    `=== Vérification des réserves ===
Rapports analysés : ${rapports.length} (mode ${write ? "écriture" : "lecture seule"})
Périmètre : ${statuses.length > 0 ? `statuts ${statuses.join(", ")}` : "TOUS les statuts"} · ${
      includeWithoutWorkbook
        ? "tous les rapports (classeur ou non)"
        : "rapports avec classeur Excel"
    }`,
  );

  let withReserves = 0;
  let failures = 0;
  let ignoredTotal = 0;
  let withoutScope = 0;
  let processed = 0;

  // Répartitions par catégorie et par statut : rendent visible la couverture
  // des VD PAG et des rapports validés, pas seulement des VD ASCENSEUR en attente.
  const byCategory = new Map();
  const byStatus = new Map();
  const record = (store, key, hasReserves) => {
    const entry = store.get(key) || { total: 0, withReserves: 0 };
    entry.total += 1;
    if (hasReserves) {
      entry.withReserves += 1;
    }
    store.set(key, entry);
  };

  for (const rapport of rapports) {
    try {
      const result = await extractReserveFromRapport(rapport, { dryRun: !write, index });
      const lines = result.detected.lignes;
      if (lines > 0) {
        withReserves += 1;
      }
      record(byCategory, rapport.category || "Sans catégorie", lines > 0);
      record(byStatus, statusLabel(rapport.status), lines > 0);

      const ignored = result.detected?.ignored || 0;
      ignoredTotal += ignored;
      if (!rapport.residency || !rapport.localisation) {
        withoutScope += 1;
      }

      let location = "—";
      if (lines === 0) {
        // Diagnostic uniquement quand la détection échoue : évite une seconde
        // lecture de fichier pour les rapports réussis.
        const preview = readRapportReserves(rapport);
        location = preview.sheetName
          ? `${preview.sheetName}@${(preview.headerRowIndex ?? 0) + 1}`
          : preview.error || "—";
      }

      if (!summaryOnly) {
        console.log(
          `${lines > 0 ? "✔" : "·"} [${statusLabel(rapport.status)}] ${rapport.name} | ${
            rapport.category || "?"
          } | ${result.state.reserveSyncStatus} | ${lines} conservée(s) | ${ignored} ignorée(s) | F="${
            rapport.residency || ""
          }" K="${rapport.localisation || ""}" | ${location} | ${result.state.reserveSyncMessage || ""}`,
        );
      }
    } catch (error) {
      failures += 1;
      console.error(`✗ ${rapport.name} : ${error.message}`);
    }

    processed += 1;
    if (processed % 500 === 0) {
      console.log(`… ${processed}/${rapports.length} traités`);
    }
  }

  console.log(
    `
=== Résumé ===
  rapports avec réserves : ${withReserves}/${rapports.length}
  erreurs : ${failures}`,
  );

  console.log(`  lignes hors périmètre ignorées (colonne F / colonne K) : ${ignoredTotal}`);

  if (withoutScope > 0) {
    console.log(
      `  /!\\ ${withoutScope} rapport(s) sans résidence ou localisation : le filtre de périmètre est inactif pour eux.`,
    );
  }

  if (byStatus.size > 0) {
    console.log("  par statut :");
    for (const [status, entry] of [...byStatus.entries()].sort((left, right) =>
      left[0].localeCompare(right[0], "fr", { numeric: true }),
    )) {
      console.log(
        `    - ${status} : ${entry.withReserves}/${entry.total} rapport(s) avec réserves`,
      );
    }
  }

  if (byCategory.size > 0) {
    console.log("  par catégorie :");
    for (const [category, entry] of [...byCategory.entries()].sort((left, right) =>
      left[0].localeCompare(right[0], "fr", { sensitivity: "base" }),
    )) {
      console.log(
        `    - ${category} : ${entry.withReserves}/${entry.total} rapport(s) avec réserves`,
      );
    }
  }

  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error("Échec de la vérification des réserves :", error);
  await mongoose.disconnect().catch(() => {});
  process.exitCode = 1;
});
