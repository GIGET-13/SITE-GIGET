import fs from "node:fs";
import path from "node:path";
import { extractReserveFromRapport } from "#features/reserves/services/extractReserveFromRapport.service";
import { buildReserveUserIndex } from "#features/reserves/services/reserveUserResolver.service";
import { UserModel } from "#features/users/models/user.model";
import { correspondanceCases } from "#shared/config/correspondanceCases.config";
import { RapportsModel } from "#shared/models/rapport.model";
import {
  ensureDirExists,
  getAaSiteBackupRoot,
  getAaSiteSourceDir,
  getWaitingDocumentsDir,
  resolveStoredRapportDirectory,
} from "#shared/services/rapportPaths.service";
import { logError, logInfo, logWarn } from "#shared/utils/logger/log";
import { normaliserEtInjecterData } from "#shared/utils/normalizeMultipart";
import { analyzeFileNameErrors, resolveUserIdByUsername } from "../services/aa-site.service.js";
import { buildDuplicateErrorMessage } from "../services/rapports-email-builder.service.js";
import {
  copyIfExists,
  normalizeExtensions,
  safeUnlink,
} from "../services/rapports-file.service.js";
import { formatDateToDb } from "../utils/rapports-date.utils.js";

export async function scanAaSiteController(req, res) {
  const directoryPath = getAaSiteSourceDir();
  const validExtensions = [".pdf", ".xlsx", ".xls", ".xlsm", ".xlsb"];
  const validFiles = {};
  const invalidFiles = {};

  try {
    const files = fs.readdirSync(directoryPath);
    const filteredFiles = files.filter((file) =>
      validExtensions.includes(path.extname(file).toLowerCase()),
    );

    for (const file of filteredFiles) {
      const fileName = path.basename(file, path.extname(file));
      const fileExt = path.extname(file).toLowerCase().substring(1);
      const fullPath = path.join(directoryPath, file);
      const fileStats = fs.statSync(fullPath);
      const base64Content = fileExt === "pdf" ? fs.readFileSync(fullPath).toString("base64") : null;
      const errors = analyzeFileNameErrors(fileName);
      const match = fileName.match(/^([A-Za-z]{2,3})(\d{8})-([^-]+)-([^-]+)-([^-]+)-([^-]+)$/);

      if (match) {
        const [, initiale, dateStr, adherentCode, categoryCode, residency, localisation] = match;
        const adherentUser = await UserModel.findOne({
          aliases: { $regex: new RegExp(`^${adherentCode}$`, "i") },
        }).lean();

        if (!adherentUser) {
          const fileKey = fileName;
          const errorMessage = `Adhérent "${adherentCode}" inconnu.`;
          if (!invalidFiles[fileKey]) {
            invalidFiles[fileKey] = {
              name: fileName,
              extensions: [fileExt],
              pdfBase64: base64Content,
              error: errorMessage,
              errorDetails: errors,
            };
          } else {
            invalidFiles[fileKey].extensions.push(fileExt);
            if (base64Content && !invalidFiles[fileKey].pdfBase64) {
              invalidFiles[fileKey].pdfBase64 = base64Content;
            }
            invalidFiles[fileKey].error = errorMessage;
            invalidFiles[fileKey].errorDetails = errors;
          }
          continue;
        }

        const formattedDate = `${dateStr.substring(0, 2)}/${dateStr.substring(2, 4)}/${dateStr.substring(4)}`;
        const fileKey = fileName;

        if (!validFiles[fileKey]) {
          const consultant = await UserModel.findOne({
            initiale: { $regex: new RegExp(`^${initiale}$`, "i") },
          }).lean();

          validFiles[fileKey] = {
            name: fileName,
            extensions: [fileExt],
            consultant: consultant ? consultant.username : null,
            date: formattedDate,
            adherent: adherentUser.username,
            category: correspondanceCases[categoryCode.toUpperCase()] || categoryCode,
            residency,
            localisation,
            fileSize: fileStats.size,
            pdfBase64: base64Content,
          };
        } else {
          validFiles[fileKey].extensions.push(fileExt);
          validFiles[fileKey].fileSize += fileStats.size;
          if (base64Content && !validFiles[fileKey].pdfBase64) {
            validFiles[fileKey].pdfBase64 = base64Content;
          }
        }
      } else {
        const fileKey = fileName;
        const errorMessage =
          errors.length > 0 ? errors.join(" ") : "Format incorrect (structure non conforme).";
        if (!invalidFiles[fileKey]) {
          invalidFiles[fileKey] = {
            name: fileName,
            extensions: [fileExt],
            pdfBase64: base64Content,
            error: errorMessage,
            errorDetails: errors,
          };
        } else {
          invalidFiles[fileKey].extensions.push(fileExt);
          if (base64Content && !invalidFiles[fileKey].pdfBase64) {
            invalidFiles[fileKey].pdfBase64 = base64Content;
          }
          invalidFiles[fileKey].error = errorMessage;
          invalidFiles[fileKey].errorDetails = errors;
        }
      }
    }

    res.status(200).json({
      valides: Object.values(validFiles),
      invalides: Object.values(invalidFiles),
    });
  } catch (error) {
    logError("Erreur lors du scan du dossier AA Site", error);
    res.status(500).json({ error: "Erreur lors du scan du dossier" });
  }
}

export async function registerAaSiteController(req, res) {
  if (typeof req.is === "function" && req.is("multipart/form-data")) {
    const normalized = normaliserEtInjecterData(req.body || {});
    req.body = normalized;
  }

  const selectedFiles = Array.isArray(req.body) ? req.body : [];
  const errors = [];
  const successes = [];

  if (selectedFiles.length === 0) {
    res.status(200).json({
      success: false,
      message: "Aucun fichier sélectionné",
      totalProcessed: 0,
      insertedCount: 0,
      errorCount: 0,
      successes: [],
      errors: [],
    });
    return;
  }

  const sourcePath = getAaSiteSourceDir();
  const baseDir = ensureDirExists(getWaitingDocumentsDir());
  const backupRoot = ensureDirExists(getAaSiteBackupRoot());
  const backupDir = path.join(backupRoot, new Date().toISOString().replace(/:/g, "-"));
  ensureDirExists(backupDir);

  // Index des comptes (prestataires / adhérents) construit à la demande : le
  // pré-remplissage des réserves ne le sollicite que si un classeur Excel existe.
  let reserveUserIndexPromise = null;
  const getReserveUserIndex = () => {
    reserveUserIndexPromise ??= buildReserveUserIndex();
    return reserveUserIndexPromise;
  };

  // Pré-remplit les réserves dès l'entrée du rapport en « rapports en attente ».
  // Ne doit jamais faire échouer le scan : toute erreur est journalisée.
  const syncRapportReserves = async (rapportDocument) => {
    try {
      const rapport =
        typeof rapportDocument?.toObject === "function"
          ? rapportDocument.toObject()
          : rapportDocument;
      const result = await extractReserveFromRapport(rapport, {
        index: await getReserveUserIndex(),
      });

      logInfo(
        `Réserves ${result.detected.lignes > 0 ? "détectées" : "absentes"} pour ${rapportDocument?.name} ` +
          `(statut ${result.state.reserveSyncStatus}, ${result.detected.lignes} ligne(s))`,
      );

      return {
        detected: result.detected.lignes > 0,
        lines: result.detected.lignes,
        contrat: result.detected.contrat,
        proprietaire: result.detected.proprietaire,
        prestataireName: result.state.reservePrestataireName || null,
        adherentName: result.state.reserveAdherentName || null,
        syncStatus: result.state.reserveSyncStatus,
      };
    } catch (error) {
      logWarn(
        `Pré-remplissage des réserves impossible pour ${rapportDocument?.name} : ${error.message}`,
      );
      return null;
    }
  };

  for (const file of selectedFiles) {
    try {
      const incomingExtensions = normalizeExtensions(file.extensions);
      const existingDoc = await RapportsModel.findOne({ name: file.name });

      if (existingDoc) {
        const existingExtensions = normalizeExtensions(existingDoc.extensions);
        const isAwaitingModification = existingDoc.status === 7 || existingDoc.status === 8;
        const newExtensions = incomingExtensions.filter(
          (extension) => !existingExtensions.includes(extension),
        );
        const duplicateExtensions = incomingExtensions.filter((extension) =>
          existingExtensions.includes(extension),
        );

        if (isAwaitingModification) {
          const originalFolderPath = resolveStoredRapportDirectory(
            existingDoc.filepath || "documents/attente-modifications",
          );

          existingDoc.extensions = [...new Set([...existingExtensions, ...incomingExtensions])];
          existingDoc.status = 0;
          existingDoc.filepath = "documents/attente-traitement";
          await existingDoc.save();

          for (const extension of incomingExtensions) {
            const sourceFile = path.join(sourcePath, `${file.name}.${extension}`);
            const destinationFile = path.join(baseDir, `${file.name}.${extension}`);
            copyIfExists(sourceFile, destinationFile);
            copyIfExists(sourceFile, path.join(backupDir, `${file.name}.${extension}`));
          }

          const nonScannedExtensions = existingExtensions.filter(
            (extension) => !incomingExtensions.includes(extension),
          );

          for (const extension of nonScannedExtensions) {
            const originalFile = path.join(originalFolderPath, `${file.name}.${extension}`);
            const destinationFile = path.join(baseDir, `${file.name}.${extension}`);
            if (copyIfExists(originalFile, destinationFile)) {
              safeUnlink(originalFile);
            }
          }

          for (const extension of incomingExtensions) {
            safeUnlink(path.join(sourcePath, `${file.name}.${extension}`));
            safeUnlink(path.join(originalFolderPath, `${file.name}.${extension}`));
          }

          const reserve = await syncRapportReserves(existingDoc);

          successes.push({
            file: file.name,
            adherent: file.adherent,
            consultant: file.consultant,
            date: file.date,
            category: file.category,
            residency: file.residency,
            localisation: file.localisation,
            extensions: incomingExtensions,
            _id: existingDoc._id.toString(),
            wasAwaitingModification: true,
            addedExtensions: newExtensions.length > 0 ? newExtensions : undefined,
            reserve,
          });
          continue;
        }

        if (duplicateExtensions.length > 0) {
          for (const extension of duplicateExtensions) {
            errors.push({
              file: file.name,
              error: buildDuplicateErrorMessage(extension, existingDoc.status),
              type: "DUPLICATE",
              details: {
                documentStatus: existingDoc.status,
                status: existingDoc.status,
                conflictingExtensions: [extension],
                adherent: file.adherent,
                consultant: file.consultant,
                date: file.date,
                category: file.category,
                residency: file.residency,
                localisation: file.localisation,
                extensions: [extension],
              },
            });
          }

          if (newExtensions.length === 0) {
            // Le rapport existe déjà avec toutes ses extensions : on
            // (re)synchronise malgré tout les réserves. Sans cet appel, un
            // rapport enregistré avant l'ajout de la fonctionnalité — ou
            // simplement re-scanné — resterait définitivement sans
            // pré-remplissage et la colonne « Réserve » afficherait « — ».
            await syncRapportReserves(existingDoc);
            continue;
          }
        }

        if (newExtensions.length > 0) {
          existingDoc.extensions = [...new Set([...existingExtensions, ...newExtensions])];
          await existingDoc.save();

          for (const extension of newExtensions) {
            const sourceFile = path.join(sourcePath, `${file.name}.${extension}`);
            const destinationFile = path.join(baseDir, `${file.name}.${extension}`);
            fs.copyFileSync(sourceFile, destinationFile);
            fs.copyFileSync(sourceFile, path.join(backupDir, `${file.name}.${extension}`));
            safeUnlink(sourceFile);
          }

          const reserve = await syncRapportReserves(existingDoc);

          successes.push({
            file: file.name,
            adherent: file.adherent,
            consultant: file.consultant,
            date: file.date,
            category: file.category,
            residency: file.residency,
            localisation: file.localisation,
            extensions: newExtensions,
            _id: existingDoc._id.toString(),
            addedExtensions: newExtensions,
            reserve,
          });
        }

        continue;
      }

      const missingExtensions = incomingExtensions.filter(
        (extension) => !fs.existsSync(path.join(sourcePath, `${file.name}.${extension}`)),
      );

      if (missingExtensions.length > 0) {
        errors.push({
          file: file.name,
          error: `Le document n'a pas pu être ajouté : sources manquantes (${missingExtensions.join(", ")}).`,
          type: "NOT_FOUND",
          details: { ...file },
        });
        continue;
      }

      const fromId = await resolveUserIdByUsername(file.consultant);
      const toId = await resolveUserIdByUsername(file.adherent);

      for (const extension of incomingExtensions) {
        const sourceFile = path.join(sourcePath, `${file.name}.${extension}`);
        const destinationFile = path.join(baseDir, `${file.name}.${extension}`);
        fs.copyFileSync(sourceFile, destinationFile);
        fs.copyFileSync(sourceFile, path.join(backupDir, `${file.name}.${extension}`));
      }

      const saved = await new RapportsModel({
        name: file.name,
        extensions: incomingExtensions,
        date: formatDateToDb(file.date),
        from: fromId,
        to: toId,
        category: file.category,
        residency: file.residency,
        localisation: file.localisation,
        status: 0,
        filepath: "documents/attente-traitement",
      }).save();

      for (const extension of incomingExtensions) {
        safeUnlink(path.join(sourcePath, `${file.name}.${extension}`));
      }

      const reserve = await syncRapportReserves(saved);

      successes.push({
        file: file.name,
        adherent: file.adherent,
        consultant: file.consultant,
        date: file.date,
        category: file.category,
        residency: file.residency,
        localisation: file.localisation,
        extensions: incomingExtensions,
        _id: saved._id.toString(),
        reserve,
      });
    } catch (error) {
      logError(`Erreur traitement ${file.name}`, error);
      const errType =
        error.code === 11000 || String(error.message || "").includes("E11000")
          ? "DUPLICATE"
          : "SYSTEM";
      const message =
        errType === "DUPLICATE"
          ? "Le document n'a pas pu être ajouté: doublon en base."
          : "Le document n'a pas pu être ajouté.";

      errors.push({
        file: file.name,
        error: message,
        type: errType,
        details: {
          adherent: file.adherent,
          consultant: file.consultant,
          date: file.date,
          category: file.category,
          residency: file.residency,
          localisation: file.localisation,
          extensions: normalizeExtensions(file.extensions),
        },
      });
    }
  }

  try {
    const backupFiles = fs.readdirSync(backupDir);
    if (backupFiles.length === 0) {
      fs.rmdirSync(backupDir);
      logInfo(`Dossier de sauvegarde vide supprimé: ${backupDir}`);
    }
  } catch (error) {
    logWarn(`Impossible de nettoyer le dossier de sauvegarde: ${error.message}`);
  }

  const insertedCount = successes.length;
  const errorCount = errors.length;
  const message = `${insertedCount} document(s) ajouté(s)${errorCount ? `, ${errorCount} échec(s)` : ""}`;

  res.status(200).json({
    success: insertedCount > 0,
    message,
    totalProcessed: selectedFiles.length,
    insertedCount,
    errorCount,
    successes,
    errors,
  });
}
