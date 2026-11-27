/**
 * ETL des réserves : lit les classeurs Excel **de tous les rapports** (validés,
 * en attente, en attente de modification) et de toutes les catégories
 * (VD ASCENSEUR, VD PAG, …), associe chaque rapport à son prestataire et son
 * adhérent, puis crée/met à jour le document `reserves` correspondant.
 *
 * Par défaut, **tout est traité** : aucun filtre de statut, et les rapports
 * déjà analysés sont relus. `--incremental` ne traite que les rapports jamais
 * analysés (`reserveCheckedAt` absent), `--statuses=0,3` restreint les statuts.
 *
 * Usage :
 *   npm run reserves:etl -- --dry-run
 *   npm run reserves:etl
 *   npm run reserves:etl -- --only="PA10092026-UNICIL-VD AE-VILLA CAMPAU-ASCENSEUR Bâtiment C"
 *   npm run reserves:etl -- --incremental    # saute les rapports déjà analysés
 *   npm run reserves:etl -- --statuses=0,3   # restreint les statuts
 *   npm run reserves:etl -- --reset --limit=50
 *
 * Options : --dry-run --limit=N --only=<nom|id> --statuses=0,3 --incremental
 *           --force --reset --concurrency=N --mapping=<fichier> --report=<fichier> --help
 */
import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import { config } from "#config/env/env.config";
import { RapportsModel } from "#shared/models/rapport.model";
import {
  extractReserveFromRapport,
  resolveRapportExcelPath,
} from "#features/reserves/services/extractReserveFromRapport.service";
import { buildReserveUserIndex } from "#features/reserves/services/reserveUserResolver.service";

const SCRIPTS_DIR = path.resolve(process.cwd(), "scripts");
const LOGS_DIR = path.resolve(process.cwd(), config.staticPaths.logsDir || "./logs");
const DEFAULT_MAPPING_PATH = path.join(SCRIPTS_DIR, "reserves-mapping.json");
const DEFAULT_UNRESOLVED_PATH = path.join(LOGS_DIR, "etl-reserves-unresolved.json");
const MAX_IDS_PER_UNRESOLVED = 25;

const MAPPING_TEMPLATE = `{
  "_comment": "Correspondances manuelles : valeur trouvée dans l'Excel → nom d'utilisateur GIGET.",
  "prestataires": {
    "A+ Solution": "A+_solutions"
  },
  "adherents": {}
}
`;

function readArgument(name) {
  const prefix = `--${name}=`;
  const found = process.argv.find((argument) => argument.startsWith(prefix));
  return found ? found.slice(prefix.length) : null;
}

function parseOptions() {
  return {
    help: process.argv.includes("--help") || process.argv.includes("-h"),
    dryRun: process.argv.includes("--dry-run"),
    force: process.argv.includes("--force"),
    reset: process.argv.includes("--reset"),
    // Sans ce drapeau, tous les rapports sont retraités (y compris validés).
    incremental: process.argv.includes("--incremental"),
    limit: Number.parseInt(readArgument("limit") || "0", 10) || 0,
    only: readArgument("only"),
    concurrency: Math.max(1, Number.parseInt(readArgument("concurrency") || "4", 10) || 4),
    statuses: (readArgument("statuses") || "")
      .split(",")
      .map((value) => Number.parseInt(value.trim(), 10))
      .filter(Number.isInteger),
    mappingPath: readArgument("mapping") || DEFAULT_MAPPING_PATH,
    reportPath: readArgument("report"),
  };
}

function printHelp() {
  console.log(`ETL des réserves GIGET

  npm run reserves:etl -- [options]

  --dry-run            Analyse sans aucune écriture (préflight détaillé)
  --limit=N            Ne traite que les N premiers rapports
  --only=<nom|id>      Ne traite qu'un rapport (nom de fichier ou identifiant)
  --statuses=0,3       Restreint aux statuts de rapport indiqués (défaut : TOUS,
                       rapports validés inclus)
  --incremental        Ne traite que les rapports jamais analysés (défaut : tout)
  --force              Resynchronise aussi les rapports déjà synchronisés
  --reset              Reconstruit les documents de réserves (fusion ignorée)
  --concurrency=N      Nombre de traitements simultanés (défaut : 4)
  --mapping=<fichier>  Correspondances manuelles (défaut : scripts/reserves-mapping.json)
  --report=<fichier>   Écrit un rapport JSON complet de l'exécution`);
}

function loadMapping(mappingPath, { createIfMissing }) {
  if (!fs.existsSync(mappingPath)) {
    if (createIfMissing) {
      fs.mkdirSync(path.dirname(mappingPath), { recursive: true });
      fs.writeFileSync(mappingPath, MAPPING_TEMPLATE, "utf8");
      console.log(`Fichier de correspondances créé : ${mappingPath}`);
    }
    return { prestataires: {}, adherents: {} };
  }

  try {
    const parsed = JSON.parse(fs.readFileSync(mappingPath, "utf8"));
    return {
      prestataires: parsed.prestataires || {},
      adherents: parsed.adherents || {},
    };
  } catch (error) {
    console.warn(`Fichier de correspondances illisible (${error.message}) : ignoré.`);
    return { prestataires: {}, adherents: {} };
  }
}

function previousUnresolved(unresolvedPath) {
  try {
    return JSON.parse(fs.readFileSync(unresolvedPath, "utf8"));
  } catch {
    return null;
  }
}

/**
 * Fusionne les valeurs non résolues des exécutions précédentes avec celles du
 * passage courant : une seule entrée par valeur (le passage courant gagne).
 *
 * @param {object[]} previousList
 * @param {Record<string, object>} currentMap
 * @returns {object[]}
 */
function mergeUnresolvedEntries(previousList = [], currentMap = {}) {
  const merged = new Map();

  for (const entry of Array.isArray(previousList) ? previousList : []) {
    if (entry?.value) {
      merged.set(entry.value, entry);
    }
  }

  for (const [value, entry] of Object.entries(currentMap || {})) {
    merged.set(value, entry);
  }

  return [...merged.values()].sort((left, right) => (right.count || 0) - (left.count || 0));
}

function recordUnresolved(store, side, value, rapport) {
  if (!value) {
    return;
  }

  const key = String(value).trim();
  const bucket = store[side][key] || { value: key, count: 0, rapportIds: [], exemples: [] };
  store[side][key] = bucket;
  bucket.count += 1;

  const rapportId = String(rapport._id);
  if (bucket.rapportIds.length < MAX_IDS_PER_UNRESOLVED && !bucket.rapportIds.includes(rapportId)) {
    bucket.rapportIds.push(rapportId);
  }

  const exemple = [rapport.residency, rapport.localisation].filter(Boolean).join(" / ");
  if (exemple && bucket.exemples.length < 5 && !bucket.exemples.includes(exemple)) {
    bucket.exemples.push(exemple);
  }
}

function toSortedList(bucket) {
  return Object.values(bucket).sort((left, right) => right.count - left.count);
}

async function buildWorkList(options) {
  // Toute catégorie portant un classeur Excel est traitée (VD ASCENSEUR,
  // VD PAG, …) : la présence du classeur est le seul critère.
  const query = { extensions: { $in: ["xlsx", "xls", "xlsm", "xlsb"] } };

  if (options.statuses.length > 0) {
    query.status = { $in: options.statuses };
  }

  if (options.only) {
    query.$or = [
      { name: options.only },
      ...(mongoose.Types.ObjectId.isValid(options.only) ? [{ _id: options.only }] : []),
    ];
  }

  let rapports = await RapportsModel.find(query)
    .select(
      "name category filepath prestataire to reserveSyncStatus reserveDetected reserveCheckedAt status residency localisation",
    )
    .sort({ date: 1, _id: 1 })
    .lean();

  let alreadySynced = 0;

  // Par défaut TOUT est retraité (validés compris). `--incremental` ne saute
  // que les rapports déjà analysés : `reserveCheckedAt` distingue « jamais
  // analysé » de « analysé, aucune réserve ».
  if (options.incremental && !options.force && !options.reset && !options.only) {
    const remaining = [];
    for (const rapport of rapports) {
      if (rapport.reserveCheckedAt) {
        alreadySynced += 1;
        continue;
      }
      remaining.push(rapport);
    }

    rapports = remaining;
  }

  if (options.limit > 0) {
    rapports = rapports.slice(0, options.limit);
  }

  return { rapports, alreadySynced };
}

function preflight(rapports) {
  let withFile = 0;
  let withoutFile = 0;

  for (const rapport of rapports) {
    if (resolveRapportExcelPath(rapport)) {
      withFile += 1;
    } else {
      withoutFile += 1;
    }
  }

  return { withFile, withoutFile };
}

async function main() {
  const options = parseOptions();

  if (options.help) {
    printHelp();
    return;
  }

  const uri = config.mongodbUri || "mongodb://127.0.0.1:27017/giget";
  const mapping = loadMapping(options.mappingPath, { createIfMissing: !options.dryRun });

  console.log("=== ETL des réserves ===");
  console.log(`Base : ${uri}`);
  console.log(
    `Mode : ${options.dryRun ? "analyse (aucune écriture)" : "écriture"}${
      options.incremental ? " · --incremental (rapports jamais analysés)" : " · tous les rapports"
    } · ${
      options.statuses.length > 0 ? `statuts ${options.statuses.join(", ")}` : "tous les statuts"
    }${options.force ? " · --force" : ""}${options.reset ? " · --reset" : ""}`,
  );

  await mongoose.connect(uri);

  const { rapports, alreadySynced } = await buildWorkList(options);
  const files = preflight(rapports);

  console.log(`Rapports déjà synchronisés, sautés : ${alreadySynced}`);
  console.log(
    `Rapports à traiter : ${rapports.length} (classeur présent : ${files.withFile}, absent : ${files.withoutFile})`,
  );

  if (rapports.length === 0) {
    console.log("Rien à faire : toutes les réserves connues sont déjà synchronisées.");
    await mongoose.disconnect();
    return;
  }

  const index = await buildReserveUserIndex();
  console.log(
    `Comptes chargés : ${index.prestataires.length} prestataires, ${index.adherents.length} adhérents`,
  );

  const counters = {
    examined: 0,
    created: 0,
    updated: 0,
    pending: 0,
    // Classeur lu, mais aucune ligne de réserve : rien à créer, rien à
    // associer. Sans ce compteur, ces rapports disparaissent du résumé et le
    // total ne retombe plus sur le nombre de rapports traités.
    empty: 0,
    noFile: 0,
    errors: 0,
    other: 0,
  };
  const unresolved = {
    generatedAt: new Date().toISOString(),
    counts: {},
    unresolved: { prestataires: {}, adherents: {} },
  };
  const report = [];

  let cursor = 0;
  const workers = Array.from(
    { length: Math.min(options.concurrency, rapports.length) },
    async () => {
      while (cursor < rapports.length) {
        const rapport = rapports[cursor];
        cursor += 1;

        try {
          const result = await extractReserveFromRapport(rapport, {
            dryRun: options.dryRun,
            index,
            overrides: mapping,
            force: options.force,
            reset: options.reset,
          });

          counters.examined += 1;

          if (result.status === "created") counters.created += 1;
          else if (result.status === "updated") counters.updated += 1;
          else if (result.state?.reserveSyncStatus === "pending_association") counters.pending += 1;
          else if (result.state?.reserveSyncStatus === "none") counters.empty += 1;
          else if (result.state?.reserveSyncStatus === "no_file") counters.noFile += 1;
          else if (result.state?.reserveSyncStatus === "error") counters.errors += 1;
          else counters.other += 1;

          if (result.state?.reserveSyncStatus === "pending_association") {
            if (!result.resolved?.prestataire) {
              recordUnresolved(
                unresolved.unresolved,
                "prestataires",
                result.resolved?.prestataireValue,
                rapport,
              );
            }
            if (!result.resolved?.adherent) {
              recordUnresolved(
                unresolved.unresolved,
                "adherents",
                result.resolved?.adherentValue,
                rapport,
              );
            }
          }

          report.push({
            rapportId: String(rapport._id),
            name: rapport.name,
            status: result.status,
            syncStatus: result.state?.reserveSyncStatus || null,
            message: result.state?.reserveSyncMessage || null,
            lines: result.detected?.lignes || 0,
            motifs: result.reasons,
          });
        } catch (error) {
          counters.errors += 1;
          console.error(`✗ ${rapport.name} : ${error.message}`);
          report.push({
            rapportId: String(rapport._id),
            name: rapport.name,
            status: "error",
            message: error.message,
          });
        }

        if (counters.examined % 100 === 0) {
          console.log(`… ${counters.examined}/${rapports.length} traités`);
        }
      }
    },
  );

  await Promise.all(workers);

  const prestatairesUnresolved = toSortedList(unresolved.unresolved.prestataires);
  const adherentsUnresolved = toSortedList(unresolved.unresolved.adherents);

  unresolved.counts = { ...counters, alreadySynced, total: rapports.length };

  console.log("\n=== Résumé ===");
  console.log(
    `  analysés                   : ${counters.examined} (sur ${rapports.length} à traiter)`,
  );
  console.log(`  sautés (déjà synchronisés) : ${alreadySynced}`);
  console.log(
    `  synchronisés              : ${counters.created + counters.updated} (créés ${counters.created}, mis à jour ${counters.updated})`,
  );
  console.log(`  en attente d'association   : ${counters.pending}`);
  console.log(`  aucune réserve détectée    : ${counters.empty}`);
  console.log(`  classeur absent            : ${counters.noFile}`);
  console.log(`  erreurs                    : ${counters.errors}`);
  if (counters.other > 0) {
    console.log(`  autres statuts             : ${counters.other}`);
  }

  if (prestatairesUnresolved.length > 0) {
    console.log(
      "\nPrestataires non résolus (ajoutez un alias ou une correspondance puis relancez) :",
    );
    for (const entry of prestatairesUnresolved) {
      console.log(
        `  - "${entry.value}" · ${entry.count} rapport(s) · ex. ${entry.exemples.join(", ") || "—"}`,
      );
    }
  }

  if (adherentsUnresolved.length > 0) {
    console.log("\nAdhérents non résolus :");
    for (const entry of adherentsUnresolved) {
      console.log(
        `  - "${entry.value}" · ${entry.count} rapport(s) · ex. ${entry.exemples.join(", ") || "—"}`,
      );
    }
  }

  if (prestatairesUnresolved.length > 0 || adherentsUnresolved.length > 0) {
    console.log(`\nCorrespondances manuelles : ${options.mappingPath}`);
  }

  if (!options.dryRun) {
    fs.mkdirSync(LOGS_DIR, { recursive: true });
    const previous = previousUnresolved(DEFAULT_UNRESOLVED_PATH);

    writeJson(DEFAULT_UNRESOLVED_PATH, {
      generatedAt: unresolved.generatedAt,
      counts: unresolved.counts,
      // On conserve la trace des valeurs historiquement non résolues tout en
      // rafraîchissant celles rencontrées lors de ce passage (une entrée par
      // valeur, jamais de doublon).
      unresolved: {
        prestataires: mergeUnresolvedEntries(
          previous?.unresolved?.prestataires,
          unresolved.unresolved.prestataires,
        ),
        adherents: mergeUnresolvedEntries(
          previous?.unresolved?.adherents,
          unresolved.unresolved.adherents,
        ),
      },
    });
    console.log(`\nJournal des non résolus : ${DEFAULT_UNRESOLVED_PATH}`);
  }

  if (options.reportPath) {
    writeJson(path.resolve(process.cwd(), options.reportPath), {
      generatedAt: new Date().toISOString(),
      counts: counters,
      report,
    });
    console.log(`Rapport détaillé : ${options.reportPath}`);
  }

  await mongoose.disconnect();
}

function writeJson(targetPath, payload) {
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.writeFileSync(targetPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
}

main().catch(async (error) => {
  console.error("Échec de l'ETL des réserves :", error);
  await mongoose.disconnect().catch(() => {});
  process.exitCode = 1;
});
