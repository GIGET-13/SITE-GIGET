import fs from "node:fs";
import path from "node:path";
import { resolveStoredRapportDirectory } from "#shared/services/rapportPaths.service";
import { formatRapportDate } from "../utils/rapports-date.utils.js";
import {
  createSavedAttachment,
  getAttachmentContentType,
  normalizeExtensions,
} from "./rapports-file.service.js";

export function buildDuplicateErrorMessage(extension, status) {
  const isExcel = ["xls", "xlsx", "xlsm", "xlsb"].includes(extension.toLowerCase());
  const isPdf = extension.toLowerCase() === "pdf";
  const label = isPdf ? "PDF" : isExcel ? "Excel" : extension.toUpperCase();

  if (status === 1 || status === 3) {
    return `Le fichier ${label} est déjà présent dans les rapports validés.`;
  }

  if (status === 0) {
    return `Le fichier ${label} est déjà présent dans les rapports en attente.`;
  }

  if (status === 7 || status === 8) {
    return `Le fichier ${label} est déjà présent dans les rapports en attente de modification.`;
  }

  return `Le fichier ${label} existe déjà.`;
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildConsultantErrorsHtml(errors = []) {
  const entries = (Array.isArray(errors) ? errors : [])
    .map((entry) => String(entry || "").trim())
    .filter(Boolean);

  if (entries.length === 0) {
    return "<p>Aucune erreur détaillée n'a été renseignée.</p>";
  }

  return `<ul>${entries.map((entry) => `<li>${escapeHtml(entry)}</li>`).join("")}</ul>`;
}

export function applyRapportTemplate(template, rapport) {
  const replacements = {
    "{date}": formatRapportDate(rapport?.date),
    "{errors}": buildConsultantErrorsHtml(rapport?.errors),
    "{rapport}": escapeHtml(rapport?.name || ""),
    "{residence}": escapeHtml(rapport?.residency || ""),
    "{localisation}": escapeHtml(rapport?.localisation || ""),
  };

  let result = String(template || "");
  for (const [token, value] of Object.entries(replacements)) {
    result = result.replaceAll(token, value);
  }

  return result;
}

export async function buildRapportEmailAttachments(rapport) {
  const mailerAttachments = [];
  const savedAttachments = [];

  if (!rapport?.name || !rapport?.filepath) {
    return { mailerAttachments, savedAttachments };
  }

  const directory = resolveStoredRapportDirectory(rapport.filepath);

  for (const extension of normalizeExtensions(rapport.extensions)) {
    const filename = `${rapport.name}.${extension}`;
    const filePath = path.join(directory, filename);

    if (!fs.existsSync(filePath)) {
      continue;
    }

    mailerAttachments.push({
      filename,
      content: fs.createReadStream(filePath),
      contentType: getAttachmentContentType(extension),
    });

    savedAttachments.push(
      createSavedAttachment({
        filename,
        contentType: getAttachmentContentType(extension),
        rapportId: rapport._id,
      }),
    );
  }

  return { mailerAttachments, savedAttachments };
}
