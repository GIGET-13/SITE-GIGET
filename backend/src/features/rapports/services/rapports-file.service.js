import fs from "node:fs";
import path from "node:path";
import {
  ensureDirExists,
  getModificationDocumentsDir,
  getValidatedDocumentsDir,
  getWaitingDocumentsDir,
} from "#shared/services/rapportPaths.service";
import { logWarn } from "#shared/utils/logger/log";

export function toAsciiFilename(filename) {
  const normalized = filename.normalize("NFKD").replace(/\p{Diacritic}/gu, "");
  const sanitized = normalized
    .replace(/[^\x20-\x7E]/g, "_")
    .replace(/["\\\r\n;]/g, "_")
    .trim();
  return sanitized || "rapport.pdf";
}

export function buildInlineContentDisposition(filename) {
  const fallbackFilename = toAsciiFilename(filename);
  const encodedFilename = encodeURIComponent(filename);
  return `inline; filename="${fallbackFilename}"; filename*=UTF-8''${encodedFilename}`;
}

export function normalizeExtensions(extensions = []) {
  return [
    ...new Set(
      (Array.isArray(extensions) ? extensions : [])
        .map((ext) =>
          String(ext || "")
            .trim()
            .toLowerCase(),
        )
        .filter(Boolean),
    ),
  ];
}

export function getAttachmentContentType(extension) {
  if (extension === "pdf") {
    return "application/pdf";
  }

  return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
}

export { createSavedAttachment } from "#shared/attachments/attachments.service";

export function safeUnlink(filePath) {
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (error) {
    logWarn(`Impossible de supprimer ${filePath}: ${error.message}`);
  }
}

export function copyIfExists(sourcePath, destinationPath) {
  if (!fs.existsSync(sourcePath)) {
    return false;
  }

  ensureDirExists(path.dirname(destinationPath));
  fs.copyFileSync(sourcePath, destinationPath);
  return true;
}

export function getTargetDirectoryByStatus(status) {
  if (status === 1 || status === 3) {
    return getValidatedDocumentsDir();
  }

  if (status === 7) {
    return getModificationDocumentsDir();
  }

  return getWaitingDocumentsDir();
}
