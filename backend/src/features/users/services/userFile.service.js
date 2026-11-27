import fs from "node:fs/promises";
import path from "node:path";
import { config } from "#config/env/env.config";

function getUsersImagesDir() {
  return path.resolve(process.cwd(), config.staticPaths.imagesDir);
}

function generateRandomFileName() {
  const length = Math.floor(Math.random() * (20 - 10 + 1)) + 10;
  const characters = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_";
  let randomFileName = "";

  for (let index = 0; index < length; index += 1) {
    randomFileName += characters.charAt(Math.floor(Math.random() * characters.length));
  }

  return randomFileName;
}

export async function saveUserImage(file) {
  if (!file) {
    return "default.png";
  }

  await fs.mkdir(getUsersImagesDir(), { recursive: true });

  const extension = path.extname(file.originalname || file.filename || "");
  const imageName = `${generateRandomFileName()}${extension}`;
  const imagePath = path.join(getUsersImagesDir(), imageName);

  await fs.writeFile(imagePath, file.buffer);

  return imageName;
}

export async function replaceUserImage(previousImage, file) {
  const imageName = await saveUserImage(file);

  if (previousImage && previousImage !== "default.png") {
    const previousImagePath = path.join(getUsersImagesDir(), previousImage);
    await fs.unlink(previousImagePath).catch(() => {});
  }

  return imageName;
}

export async function deleteUserImage(imageName) {
  if (!imageName || imageName === "default.png") {
    return false;
  }

  const imagePath = path.join(getUsersImagesDir(), imageName);
  await fs.unlink(imagePath).catch(() => {});
  return true;
}
