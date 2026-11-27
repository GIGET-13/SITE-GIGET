import fs from 'fs';
import path from 'path';

/* global process */
export const HTML_DIR = 'C:/nginx-1.26.1/html/giget.fr-frontend/';
export const DIST_DIR = path.join(process.cwd(), 'src/dist');
export const FILES_TO_KEEP = ['updates', 'SUIVI PARC.xlsm', 'certificats'];

export function isUnsafeTarget(directory) {
  const resolved = path.resolve(directory);
  return resolved === path.parse(resolved).root;
}

export function validateTarget(directory) {
  if (typeof directory !== 'string' || directory.trim() === '') {
    throw new Error('Répertoire cible non défini.');
  }
  const resolved = path.resolve(directory);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Répertoire cible introuvable : ${resolved}`);
  }
  const stat = fs.statSync(resolved);
  if (!stat.isDirectory()) {
    throw new Error(`La cible n'est pas un répertoire : ${resolved}`);
  }
  if (isUnsafeTarget(resolved)) {
    throw new Error(`Répertoire cible dangereux (racine) : ${resolved}`);
  }
  return resolved;
}

export function clearDirectory(directory, filesToKeep = FILES_TO_KEEP) {
  const target = validateTarget(directory);
  if (!Array.isArray(filesToKeep)) {
    throw new Error('Liste blanche invalide (tableau attendu).');
  }

  fs.readdirSync(target).forEach((file) => {
    const filePath = path.join(target, file);
    let stat;
    try {
      stat = fs.lstatSync(filePath);
    } catch {
      return;
    }

    const shouldKeep = filesToKeep.some((item) => {
      if (typeof item !== 'string' || item.trim() === '') return false;
      return path.resolve(target, item) === path.resolve(filePath);
    });

    if (shouldKeep) return;

    if (stat.isDirectory()) {
      fs.rmSync(filePath, { recursive: true, force: true });
      console.log(`Dossier supprimé : ${filePath}`);
    } else {
      fs.unlinkSync(filePath);
      console.log(`Fichier supprimé : ${filePath}`);
    }
  });
}

export function copyDirectory(source, destination) {
  const srcResolved = path.resolve(source);
  if (!fs.existsSync(srcResolved)) {
    console.error(`Le répertoire source ${srcResolved} est introuvable.`);
    process.exitCode = 1;
    throw new Error(`Répertoire source introuvable : ${srcResolved}`);
  }

  if (!fs.existsSync(destination)) {
    fs.mkdirSync(destination, { recursive: true });
    console.log(`Création du répertoire de destination : ${destination}`);
  }

  fs.readdirSync(srcResolved).forEach((file) => {
    const srcFile = path.join(srcResolved, file);
    const destFile = path.join(destination, file);

    if (fs.lstatSync(srcFile).isDirectory()) {
      copyDirectory(srcFile, destFile);
    } else {
      fs.copyFileSync(srcFile, destFile);
      console.log(`Fichier copié : ${srcFile} -> ${destFile}`);
    }
  });
}

export function deploy(targetOrOptions = {}) {
  const target =
    typeof targetOrOptions === 'string'
      ? targetOrOptions
      : (targetOrOptions?.target ?? process.env.DEPLOY_HTML_DIR ?? HTML_DIR);
  const dist =
    typeof targetOrOptions === 'object' && targetOrOptions?.dist
      ? targetOrOptions.dist
      : DIST_DIR;

  const resolvedTarget = validateTarget(target);

  console.log('Nettoyage du répertoire servi...');
  clearDirectory(resolvedTarget, FILES_TO_KEEP);

  console.log('Copie des fichiers depuis dist vers le répertoire servi...');
  copyDirectory(dist, resolvedTarget);

  console.log('Déploiement terminé avec succès !');
  return { target: resolvedTarget, dist };
}

const invokedAsScript =
  process.argv[1] && import.meta.url.includes(path.basename(process.argv[1]));
if (invokedAsScript) {
  try {
    deploy();
  } catch (error) {
    console.error(`Déploiement échoué : ${error.message}`);
    process.exitCode = 1;
  }
}
