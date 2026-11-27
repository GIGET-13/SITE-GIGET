import fs from "node:fs";
import path from "node:path";
import { config } from "#config/env/env.config";

function normalizeStoredFilepath(storedFilepath = "") {
  const normalized = String(storedFilepath || "")
    .replace(/\\/g, "/")
    .trim();

  if (!normalized) {
    return "";
  }

  if (normalized === "documents") {
    return "";
  }

  if (normalized.startsWith("documents/")) {
    return normalized.slice("documents/".length);
  }

  return normalized;
}

export function resolveDocumentsRoot() {
  return path.resolve(process.cwd(), config.staticPaths.documentsDir);
}

export function resolveStoredRapportDirectory(storedFilepath = "") {
  const relativePath = normalizeStoredFilepath(storedFilepath);
  return relativePath ? path.resolve(resolveDocumentsRoot(), relativePath) : resolveDocumentsRoot();
}

export function resolveRapportStoredFilepathByStatus(status) {
  if (status === 1 || status === 3) {
    return "documents/valides";
  }

  if (status === 7 || status === 8) {
    return "documents/attente-modifications";
  }

  return "documents/attente-traitement";
}

export function getWaitingDocumentsDir() {
  return resolveStoredRapportDirectory("documents/attente-traitement");
}

export function getValidatedDocumentsDir() {
  return resolveStoredRapportDirectory("documents/valides");
}

export function getModificationDocumentsDir() {
  return resolveStoredRapportDirectory("documents/attente-modifications");
}

/** Dossier source AA SITE : source unique `config.rapports.aaSiteSourceDir`
 *  (variable `RAPPORTS_AA_SITE_SOURCE_DIR`, défaut dans `config/env/env.config.js`). */
export function getAaSiteSourceDir() {
  return config.rapports.aaSiteSourceDir;
}

export function getAaSiteBackupRoot() {
  return path.join(getAaSiteSourceDir(), "SAUVEGARDE");
}

export function ensureDirExists(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }

  return dirPath;
}

export function resolveRapportFilePath(rapport, extension) {
  if (!rapport?.name) {
    return null;
  }

  const directory = resolveStoredRapportDirectory(rapport.filepath);
  return path.join(directory, `${rapport.name}.${extension}`);
}
