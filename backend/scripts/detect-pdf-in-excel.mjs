/**
 * Détecte les fichiers à extension Excel (.xlsx/.xls/.xlsm/.xlsb) qui sont en
 * réalité des PDF (signature « %PDF- » dans les premiers octets).
 *
 * STRICTEMENT EN LECTURE SEULE : le script ne renomme rien, ne déplace rien, ne
 * supprime rien, ne corrige aucune extension, n'écrit rien en base et ne modifie
 * aucun dossier de rapports. Sa seule sortie est la liste des rapports concernés
 * (plus, uniquement si `--out=` est fourni, un fichier texte contenant la liste).
 *
 * Usage :
 *   node --env-file=.env scripts/detect-pdf-in-excel.mjs
 *   node --env-file=.env scripts/detect-pdf-in-excel.mjs --dir="D:\\AA SITE\\Rapports en attente"
 *   node --env-file=.env scripts/detect-pdf-in-excel.mjs --include-aa-site
 *   node --env-file=.env scripts/detect-pdf-in-excel.mjs --no-recursive
 *   node --env-file=.env scripts/detect-pdf-in-excel.mjs --include-other
 *   node --env-file=.env scripts/detect-pdf-in-excel.mjs --out=logs/pdf-dans-excel.txt
 *
 * Sans `--dir`, le script scanne le dossier des documents de l'application
 * (`STATIC_DOCUMENTS_DIR`, tous les sous-dossiers : attente-traitement, valides,
 * attente-modifications).
 */
import fs from "node:fs";
import path from "node:path";
import {
  getAaSiteSourceDir,
  resolveDocumentsRoot,
} from "#shared/services/rapportPaths.service";

/** Extensions examinées : celles censées contenir un classeur Excel. */
const EXCEL_EXTENSIONS = new Set(["xlsx", "xls", "xlsm", "xlsb"]);

function readArgument(name) {
  const prefix = `--${name}=`;
  const found = process.argv.find((argument) => argument.startsWith(prefix));
  return found ? found.slice(prefix.length) : null;
}

/**
 * Identifie le vrai type d'un fichier d'après ses premiers octets.
 *
 * @param {string} filePath
 * @returns {{kind: string, label: string}|null} `null` si le fichier est illisible.
 */
function sniffFileType(filePath) {
  let handle;

  try {
    handle = fs.openSync(filePath, "r");
    const buffer = Buffer.alloc(512);
    const read = fs.readSync(handle, buffer, 0, buffer.length, 0);
    const head = buffer.subarray(0, read);
    const asText = head.toString("latin1").trimStart().toLowerCase();

    if (asText.startsWith("%pdf-")) {
      return { kind: "pdf", label: "PDF" };
    }

    if (head[0] === 0x50 && head[1] === 0x4b) {
      return { kind: "zip", label: "ZIP (xlsx/xlsm)" };
    }

    if (head[0] === 0xd0 && head[1] === 0xcf && head[2] === 0x11 && head[3] === 0xe0) {
      return { kind: "ole2", label: "OLE2 (xls)" };
    }

    if (asText.startsWith("<?xml") || asText.includes("<html")) {
      return { kind: "html", label: "HTML/XML" };
    }

    return { kind: "unknown", label: "contenu inconnu" };
  } catch {
    return null;
  } finally {
    if (handle !== undefined) {
      fs.closeSync(handle);
    }
  }
}

/**
 * Liste les fichiers d'un dossier (récursivement par défaut).
 *
 * @param {string} rootDir
 * @param {{recursive: boolean, errors: string[]}} options
 * @returns {string[]}
 */
function listFiles(rootDir, { recursive, errors }) {
  const files = [];
  const stack = [rootDir];

  while (stack.length > 0) {
    const directory = stack.pop();
    let entries;

    try {
      entries = fs.readdirSync(directory, { withFileTypes: true });
    } catch (error) {
      errors.push(`${directory} : ${error.message}`);
      continue;
    }

    for (const entry of entries) {
      const fullPath = path.join(directory, entry.name);

      if (entry.isDirectory()) {
        if (recursive) {
          stack.push(fullPath);
        }
        continue;
      }

      if (entry.isFile()) {
        files.push(fullPath);
      }
    }
  }

  return files;
}

function main() {
  const explicitDir = readArgument("dir");
  const outPath = readArgument("out");
  const includeAaSite = process.argv.includes("--include-aa-site");
  const includeOther = process.argv.includes("--include-other");
  const recursive = !process.argv.includes("--no-recursive");

  const roots = explicitDir ? [path.resolve(explicitDir)] : [resolveDocumentsRoot()];
  if (includeAaSite) {
    roots.push(getAaSiteSourceDir());
  }

  console.log("=== Fichiers Excel qui sont en réalité des PDF ===");
  console.log(`Recherche ${recursive ? "récursive" : "non récursive"} dans :`);
  for (const root of roots) {
    console.log(`  - ${root}`);
  }
  console.log("");

  const errors = [];
  const pdfMismatches = [];
  const otherAnomalies = [];
  let scanned = 0;

  for (const root of roots) {
    if (!fs.existsSync(root)) {
      errors.push(`${root} : dossier introuvable`);
      continue;
    }

    for (const file of listFiles(root, { recursive, errors })) {
      const extension = path.extname(file).slice(1).toLowerCase();
      if (!EXCEL_EXTENSIONS.has(extension)) {
        continue;
      }

      scanned += 1;
      const type = sniffFileType(file);

      if (!type) {
        errors.push(`${file} : fichier illisible`);
        continue;
      }

      const record = {
        file,
        root,
        extension,
        type,
        reportName: path.basename(file, path.extname(file)),
      };

      if (type.kind === "pdf") {
        pdfMismatches.push(record);
      } else if (type.kind !== "zip" && type.kind !== "ole2") {
        otherAnomalies.push(record);
      }
    }
  }

  console.log(`Fichiers à extension Excel examinés : ${scanned}`);

  if (pdfMismatches.length === 0) {
    console.log("\nAucun fichier à extension Excel n'est en réalité un PDF.");
  } else {
    console.log(
      `\n=== ${pdfMismatches.length} fichier(s) à extension Excel qui sont en réalité des PDF ===`,
    );

    const byRoot = new Map();
    for (const item of pdfMismatches) {
      const list = byRoot.get(item.root) || [];
      list.push(item);
      byRoot.set(item.root, list);
    }

    for (const [root, list] of byRoot) {
      console.log(`\n[${root}]`);
      for (const item of list.sort((left, right) =>
        left.reportName.localeCompare(right.reportName, "fr", { sensitivity: "base" }),
      )) {
        console.log(
          `  X ${path.basename(item.file)}  (extension .${item.extension}, contenu réel : ${item.type.label})`,
        );
      }
    }

    const reportNames = [...new Set(pdfMismatches.map((item) => item.reportName))].sort(
      (left, right) => left.localeCompare(right, "fr", { sensitivity: "base" }),
    );

    console.log(`\n=== Liste des noms de rapports concernés (${reportNames.length}) ===`);
    for (const name of reportNames) {
      console.log(name);
    }

    if (outPath) {
      const target = path.resolve(process.cwd(), outPath);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, `${reportNames.join("\n")}\n`, "utf8");
      console.log(`\nListe écrite (UTF-8) : ${target}`);
    }
  }

  if (includeOther && otherAnomalies.length > 0) {
    console.log(
      `\n=== ${otherAnomalies.length} fichier(s) à extension Excel au contenu inattendu (hors PDF) ===`,
    );
    for (const item of otherAnomalies) {
      console.log(`  ? ${item.file}  (contenu réel : ${item.type.label})`);
    }
  }

  if (errors.length > 0) {
    console.log(`\n=== ${errors.length} dossier(s)/fichier(s) illisible(s) ===`);
    for (const error of errors) {
      console.log(`  ! ${error}`);
    }
  }

  console.log(
    "\n(Aucun fichier n'a été modifié, renommé, déplacé, supprimé ni écrit en base.)",
  );
}

main();
