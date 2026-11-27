import fs from "node:fs/promises";
import path from "node:path";
import { config } from "#config/env/env.config";

function getUsersImagesDir() {
  return path.resolve(process.cwd(), config.staticPaths.imagesDir);
}

function getMimeTypeFromExtension(extension) {
  switch (extension) {
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".svg":
      return "image/svg+xml";
    case ".gif":
      return "image/gif";
    default:
      return "image/png";
  }
}

export async function buildUserImageBase64(imageName) {
  if (!imageName || imageName === "default.png") {
    return null;
  }

  try {
    const imagePath = path.join(getUsersImagesDir(), imageName);
    const imageBuffer = await fs.readFile(imagePath);
    const extension = path.extname(imageName).toLowerCase();
    const mimeType = getMimeTypeFromExtension(extension);

    return `data:${mimeType};base64,${imageBuffer.toString("base64")}`;
  } catch {
    return null;
  }
}
