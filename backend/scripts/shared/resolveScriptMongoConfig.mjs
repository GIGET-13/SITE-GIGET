import { config } from "../../src/config/env/env.config.js";

function databaseNameFromUri(uri) {
  try {
    return decodeURIComponent(new URL(uri).pathname.replace(/^\/+/, "").trim());
  } catch {
    return "";
  }
}

function redactUri(uri) {
  try {
    const parsed = new URL(uri);
    if (parsed.password) parsed.password = "***";
    if (parsed.username) parsed.username = "***";
    return parsed.toString();
  } catch {
    return "<URI MongoDB invalide>";
  }
}

export function resolveScriptMongoConfig({ requireExplicit = false } = {}) {
  const mongoUri = String(
    process.env.SCRIPT_MONGODB_URI || process.env.MONGO_URI || config.mongodbUri || "",
  ).trim();
  const databaseName = String(
    process.env.SCRIPT_TARGET_DB || databaseNameFromUri(mongoUri) || "",
  ).trim();

  if (!mongoUri) throw new Error("Aucune URI MongoDB n'est configurée.");
  if (!databaseName) throw new Error("Le nom de base MongoDB est introuvable.");
  if (requireExplicit && !process.env.SCRIPT_TARGET_DB && !process.env.SCRIPT_MONGODB_URI) {
    throw new Error(
      "Ce script d'atelier requiert SCRIPT_TARGET_DB ou SCRIPT_MONGODB_URI explicite.",
    );
  }

  return {
    mongoUri,
    databaseName,
    displayUri: redactUri(mongoUri),
  };
}
