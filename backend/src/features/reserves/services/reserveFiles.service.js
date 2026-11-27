import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { config } from "#config/env/env.config";

const ALLOWED_IMAGE_MIME_TYPES = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
  ["image/gif", ".gif"],
]);

function sanitizePathSegment(value) {
  return (
    String(value || "")
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "") || "file"
  );
}

function resolveReservePhotosRoot() {
  return path.resolve(process.cwd(), config.staticPaths.documentsDir, "reserves", "photos");
}

function resolveFileExtension(file) {
  const mimeExtension = ALLOWED_IMAGE_MIME_TYPES.get(file?.mimetype);
  if (mimeExtension) {
    return mimeExtension;
  }

  const originalExtension = path.extname(file?.originalname || "").toLowerCase();
  if ([".jpg", ".jpeg", ".png", ".webp", ".gif"].includes(originalExtension)) {
    return originalExtension === ".jpeg" ? ".jpg" : originalExtension;
  }

  return null;
}

export function ensurePhotoUploadIsSupported(file) {
  const extension = resolveFileExtension(file);
  if (!extension) {
    const error = new Error("Format d'image non supporté.");
    error.statusCode = 400;
    throw error;
  }

  return extension;
}

export async function saveReservePhoto({ reserveId, reserveType, file }) {
  const extension = ensurePhotoUploadIsSupported(file);
  const reserveFolder = sanitizePathSegment(reserveId);
  const typeFolder = sanitizePathSegment(reserveType);
  const fileName = `${Date.now()}-${crypto.randomUUID()}-${sanitizePathSegment(path.parse(file.originalname || "photo").name)}${extension}`;
  const targetDirectory = path.join(resolveReservePhotosRoot(), reserveFolder, typeFolder);
  const absoluteFilePath = path.join(targetDirectory, fileName);

  await fs.mkdir(targetDirectory, { recursive: true });
  await fs.writeFile(absoluteFilePath, file.buffer);

  return `/documents/reserves/photos/${reserveFolder}/${typeFolder}/${fileName}`;
}
