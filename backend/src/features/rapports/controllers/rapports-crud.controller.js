import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import JSZip from "jszip";
import {
  extractReserveFromRapport,
  resolveRapportExcelPath,
} from "#features/reserves/services/extractReserveFromRapport.service";
import { resolveRequestIdentity } from "#features/users/auth/middlewares/apiAuth.middleware";
import { UserModel } from "#features/users/models/user.model";
import { RapportsModel } from "#shared/models/rapport.model";
import {
  ensureDirExists,
  getAaSiteBackupRoot,
  getAaSiteSourceDir,
  getValidatedDocumentsDir,
  getWaitingDocumentsDir,
  resolveRapportStoredFilepathByStatus,
  resolveStoredRapportDirectory,
} from "#shared/services/rapportPaths.service";
import { logError, logInfo, logWarn } from "#shared/utils/logger/log";
import {
  buildInlineContentDisposition,
  getTargetDirectoryByStatus,
  normalizeExtensions,
  safeUnlink,
} from "../services/rapports-file.service.js";
import { mergeRapportsToXlsx } from "../services/rapports-merge.service.js";
import {
  buildRapportsBasePipeline,
  canAccessRapport,
  fetchRapports,
  fetchRapportsFacets,
  parseFilters,
  parseStatuses,
  resolveRapportsScope,
} from "../services/rapportsQuery.service.js";

// Statuts qui valident un rapport : la validation est refusée tant que les
// réserves détectées ne sont pas rattachées à un prestataire et un adhérent.
const VALIDATION_STATUSES = [1, 3];

async function syncRapportReserves(rapportDocument) {
  try {
    const rapport =
      typeof rapportDocument?.toObject === "function"
        ? rapportDocument.toObject()
        : rapportDocument;
    const result = await extractReserveFromRapport(rapport);

    return {
      status: result.status,
      lines: result.detected.lignes,
      syncStatus: result.state.reserveSyncStatus,
      message: result.state.reserveSyncMessage || null,
    };
  } catch (error) {
    logError(`Synchronisation des réserves impossible pour ${rapportDocument?.name}`, error);
    return { status: "error", message: error.message };
  }
}

export async function getRapportsStatusController(req, res) {
  try {
    const {
      status,
      statuses,
      page,
      limit,
      search = "",
      sort,
      sortDirection,
      filters: rawFilters,
    } = req.query;

    const paginated =
      page !== undefined ||
      limit !== undefined ||
      Boolean(search) ||
      Boolean(sort) ||
      Boolean(rawFilters) ||
      Boolean(statuses);

    const filters = parseFilters(rawFilters);
    // Identité : clé de session vérifiée (req.user) ; repli transitoire sur
    // l'identité déclarée par le client pendant la période de compatibilité.
    const { userId } = resolveRequestIdentity(req);
    const { scopeMatch } = await resolveRapportsScope({ status, statuses, userId });
    const result = await fetchRapports({
      scopeMatch,
      filters,
      search,
      sort,
      sortDirection,
      page,
      limit,
      paginated,
    });

    if (!paginated) {
      res.status(200).json(result.data);
      return;
    }

    res.status(200).json(result);
  } catch (error) {
    const statusCode = error?.statusCode || 500;
    const message = error?.message || "Erreur lors du chargement des rapports";
    res.status(statusCode).json({ message });
  }
}

export async function getRapportsStatusFacetsController(req, res) {
  try {
    const { status, statuses } = req.query;
    const { userId } = resolveRequestIdentity(req);
    const { scopeMatch } = await resolveRapportsScope({ status, statuses, userId });
    const facets = await fetchRapportsFacets({ scopeMatch });
    res.status(200).json(facets);
  } catch (error) {
    const statusCode = error?.statusCode || 500;
    const message = error?.message || "Erreur lors du chargement des facettes des rapports";
    res.status(statusCode).json({ message });
  }
}

async function loadCallerUser(req) {
  const identity = resolveRequestIdentity(req);
  if (identity.source === "none") {
    return null;
  }

  if (identity.user) {
    return identity.user;
  }

  if (identity.userId) {
    try {
      const found = await UserModel.findById(identity.userId).lean();
      if (found) {
        return found;
      }
    } catch {
      // Identifiant invalide ou compte supprimé : on retombe sur l'identité légataire.
    }
  }

  if (identity.role) {
    return {
      _id: identity.userId || null,
      role: identity.role,
      username: identity.username || null,
      aliases: [],
    };
  }

  return null;
}

export async function getRapportBase64Controller(req, res) {
  // Adresses : `GET /api/rapports/:id/file` (canonique) et
  // `GET /api/rapports/base64?id=…` (alias historique).
  const id = req.params.id || req.query.id;
  const rapport = await RapportsModel.findById(id)
    .select("filepath name to prestataire")
    .lean();

  if (!rapport || !rapport.name || !rapport.filepath) {
    res.status(404).json({ error: "Rapport introuvable ou informations incomplètes" });
    return;
  }

  const caller = await loadCallerUser(req);
  if (!(await canAccessRapport(caller, rapport))) {
    res.status(404).json({ error: "Rapport introuvable ou informations incomplètes" });
    return;
  }

  const filename = `${rapport.name}.pdf`;
  const filepath = path.join(resolveStoredRapportDirectory(rapport.filepath), filename);

  try {
    const fileBuffer = await fsp.readFile(filepath);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", buildInlineContentDisposition(filename));
    res.status(200).send(fileBuffer);
  } catch (error) {
    if (error?.code === "ENOENT") {
      res.status(404).json({ error: "Fichier PDF introuvable" });
      return;
    }

    logError(`Erreur lors de la lecture du PDF du rapport ${id}`, error);
    res.status(500).json({ error: "Erreur lors de la lecture du fichier PDF" });
  }
}

export async function downloadRapportsController(req, res) {
  const { ids, extensions, filters: rawFilters, status, statuses } = req.body || {};
  const requestedIds = Array.isArray(ids) ? ids.filter(Boolean) : [];
  const requestedExtensions = Array.isArray(extensions)
    ? extensions
        .map((extension) =>
          String(extension || "")
            .trim()
            .toLowerCase(),
        )
        .filter(Boolean)
    : null;

  let rapports = [];

  if (requestedIds.length > 0) {
    const allRapports = await RapportsModel.find({ _id: { $in: requestedIds } })
      .select("name filepath to prestataire")
      .lean();

    const caller = await loadCallerUser(req);
    rapports = [];
    for (const candidate of allRapports) {
      if (await canAccessRapport(caller, candidate)) {
        rapports.push(candidate);
      }
    }
  } else {
    const parsedStatuses = parseStatuses(status, statuses);
    if (parsedStatuses.length === 0) {
      res.status(400).json({ message: "Aucun rapport à télécharger : ids ou statuts manquants." });
      return;
    }

    // Identité : clé de session vérifiée (req.user) ; repli transitoire sur
    // l'identité déclarée par le client pendant la période de compatibilité.
    const { userId } = resolveRequestIdentity(req);
    const { scopeMatch } = await resolveRapportsScope({ status, statuses, userId });
    const filters = parseFilters(rawFilters);
    const pipeline = buildRapportsBasePipeline({ scopeMatch, filters, search: "" });

    rapports = await RapportsModel.aggregate([
      ...pipeline,
      {
        $project: {
          name: 1,
          filepath: 1,
        },
      },
    ]);
  }

  const rapportsMap = new Map(rapports.map((rapport) => [rapport._id.toString(), rapport]));
  const orderedIds =
    requestedIds.length > 0 ? requestedIds : rapports.map((rapport) => rapport._id.toString());
  const zip = new JSZip();

  for (const id of orderedIds) {
    const rapport = rapportsMap.get(id);
    if (!rapport?.name || !rapport?.filepath) {
      continue;
    }

    try {
      const dirPath = resolveStoredRapportDirectory(rapport.filepath);
      const files = await fsp.readdir(dirPath);
      const matchingFiles = files.filter((file) => {
        const parsed = path.parse(file);
        const ext = parsed.ext.slice(1).toLowerCase();
        return (
          parsed.name === rapport.name &&
          (!requestedExtensions || requestedExtensions.includes(ext))
        );
      });

      for (const file of matchingFiles) {
        const fullPath = path.join(dirPath, file);
        const buffer = await fsp.readFile(fullPath);
        zip.file(file, buffer);
      }
    } catch {}
  }

  const content = await zip.generateAsync({ type: "nodebuffer" });
  res.setHeader("Content-Type", "application/zip");
  res.setHeader("Content-Disposition", "attachment; filename=rapports.zip");
  res.status(200).send(content);
}

/**
 * Fusionne les classeurs Excel des rapports sélectionnés en un classeur unique
 * (un seul onglet, mêmes colonnes, lignes du périmètre de chaque rapport).
 */
export async function downloadMergedRapportsController(req, res) {
  const { ids } = req.body || {};
  const requestedIds = Array.isArray(ids)
    ? [...new Set(ids.filter(Boolean).map((id) => String(id)))]
    : [];

  if (requestedIds.length === 0) {
    res.status(400).json({ message: "Aucun rapport à fusionner : ids manquants." });
    return;
  }

  try {
    const rapports = await RapportsModel.find({ _id: { $in: requestedIds } })
      .select("name filepath residency localisation")
      .lean();
    const rapportsMap = new Map(rapports.map((rapport) => [rapport._id.toString(), rapport]));

    const entries = [];
    const missingFiles = [];

    for (const id of requestedIds) {
      const rapport = rapportsMap.get(id);

      if (!rapport) {
        continue;
      }

      const excelPath = resolveRapportExcelPath(rapport);

      if (!excelPath) {
        missingFiles.push(rapport.name || id);
        continue;
      }

      entries.push({
        name: rapport.name,
        excelPath,
        residency: rapport.residency || null,
        localisation: rapport.localisation || null,
      });
    }

    if (entries.length === 0) {
      res.status(404).json({ message: "Aucun classeur Excel trouvé pour la sélection." });
      return;
    }

    const { buffer, merged, skipped } = await mergeRapportsToXlsx(entries);

    if (merged.length === 0 || !buffer) {
      res.status(422).json({
        message:
          "Aucun classeur exploitable dans la sélection : structure de réserves non reconnue.",
      });
      return;
    }

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.setHeader("Content-Disposition", "attachment; filename=reserves-fusionnees.xlsx");
    res.setHeader("X-Merged-Count", String(merged.length));
    res.setHeader("X-Skipped-Count", String(missingFiles.length + skipped.length));
    res.status(200).send(buffer);
  } catch (error) {
    logError("Erreur lors de la fusion des classeurs de réserves", error);
    res.status(500).json({ message: "La fusion des classeurs a échoué." });
  }
}

export async function changeRapportStatusController(req, res) {
  try {
    // Adresses : `POST /api/rapports/:id/status` (canonique) et
    // `POST /api/rapports/change-status` (alias historique, `_id` au corps).
    const { status, errors = [], prestataireId, adherentId } = req.body || {};
    const _id = req.params.id || req.body?._id;

    const rapport = await RapportsModel.findById(_id);
    if (!rapport) {
      res.status(404).json({ success: false, message: "Rapport non trouvé" });
      return;
    }

    const caller = await loadCallerUser(req);
    if (!(await canAccessRapport(caller, rapport))) {
      res.status(404).json({ success: false, message: "Rapport non trouvé" });
      return;
    }

    if (![0, 1, 3, 7].includes(status)) {
      res.status(400).json({
        success: false,
        message: "Statut invalide. Les valeurs acceptées sont 0, 1, 3 et 7.",
      });
      return;
    }

    const targetPrestataire = prestataireId || rapport.prestataire;
    const targetAdherent = adherentId || rapport.to;

    // Garde-fou : une réserve détectée dans le classeur doit être rattachée
    // avant que le rapport puisse être validé (association depuis la modale).
    if (VALIDATION_STATUSES.includes(status) && rapport.reserveDetected) {
      if (!targetPrestataire || !targetAdherent) {
        res.status(400).json({
          success: false,
          code: "RESERVE_ASSOCIATION_REQUIRED",
          message:
            "Réserve détectée : associez le prestataire et l'adhérent avant de valider le rapport.",
          detected: {
            prestataireName: rapport.reservePrestataireName || null,
            adherentName: rapport.reserveAdherentName || null,
            lines: rapport.reserveLines || 0,
            prestataireMissing: !targetPrestataire,
            adherentMissing: !targetAdherent,
          },
        });
        return;
      }
    }

    const sourceDir = resolveStoredRapportDirectory(rapport.filepath);
    const targetDir = ensureDirExists(getTargetDirectoryByStatus(status));
    const extensions = normalizeExtensions(rapport.extensions);

    if (sourceDir !== targetDir) {
      const filesExist = extensions.every((extension) =>
        fs.existsSync(path.join(sourceDir, `${rapport.name}.${extension}`)),
      );

      if (!filesExist) {
        res
          .status(400)
          .json({ success: false, message: "Certains fichiers du rapport sont manquants" });
        return;
      }

      for (const extension of extensions) {
        const sourcePath = path.join(sourceDir, `${rapport.name}.${extension}`);
        const targetPath = path.join(targetDir, `${rapport.name}.${extension}`);

        try {
          fs.renameSync(sourcePath, targetPath);
        } catch (error) {
          logError(`Erreur lors du déplacement du fichier ${sourcePath} vers ${targetPath}`, error);
          try {
            fs.copyFileSync(sourcePath, targetPath);
            fs.unlinkSync(sourcePath);
          } catch (copyError) {
            res.status(500).json({
              success: false,
              message: `Erreur lors du déplacement du fichier: ${copyError.message}`,
            });
            return;
          }
        }
      }
    }

    const updateData = { status };
    if (status === 7) {
      updateData.errors = errors.filter((entry) => entry?.trim());
    } else {
      updateData.errors = [];
    }

    updateData.filepath = resolveRapportStoredFilepathByStatus(status);

    if (prestataireId) {
      updateData.prestataire = prestataireId;
    }
    if (adherentId) {
      updateData.to = adherentId;
    }

    await RapportsModel.findByIdAndUpdate(_id, updateData);
    const updatedRapport = await RapportsModel.findById(_id);

    // Les fichiers viennent de changer de dossier : on (re)synchronise les
    // réserves sur le nouvel emplacement après validation.
    let reserve = null;
    if (VALIDATION_STATUSES.includes(status)) {
      reserve = await syncRapportReserves(updatedRapport);
    }

    res.status(200).json({
      success: true,
      message: "Le rapport a été mis à jour avec succès",
      reserve,
      rapport: {
        _id: updatedRapport._id,
        name: updatedRapport.name,
        status: updatedRapport.status,
        errors: updatedRapport.errors || [],
        reserveDetected: updatedRapport.reserveDetected === true,
        reserveSyncStatus: updatedRapport.reserveSyncStatus || "none",
        reserveSyncMessage: updatedRapport.reserveSyncMessage || null,
        reservePrestataireName: updatedRapport.reservePrestataireName || null,
        reserveAdherentName: updatedRapport.reserveAdherentName || null,
        reserveLines: updatedRapport.reserveLines || 0,
      },
    });
  } catch (error) {
    logError("Erreur lors du changement de statut d'un rapport", error);
    res.status(500).json({
      success: false,
      message: `Une erreur est survenue: ${error.message}`,
    });
  }
}

export async function deleteRapportController(req, res) {
  try {
    // Adresses : `DELETE /api/rapports/:id` (canonique) et
    // `DELETE /api/rapports/delete/:_id` (alias historique).
    const _id = req.params.id || req.params._id;
    const rapport = await RapportsModel.findById(_id);

    if (!rapport) {
      res.status(404).json({ success: false, message: "Rapport non trouvé" });
      return;
    }

    const caller = await loadCallerUser(req);
    if (!(await canAccessRapport(caller, rapport))) {
      res.status(404).json({ success: false, message: "Rapport non trouvé" });
      return;
    }

    const reportDirectory = resolveStoredRapportDirectory(rapport.filepath);
    const extensions = normalizeExtensions(rapport.extensions);

    for (const extension of extensions) {
      const filePath = path.join(reportDirectory, `${rapport.name}.${extension}`);
      try {
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
          logInfo(`Fichier supprimé: ${filePath}`);
        } else {
          logWarn(`Fichier non trouvé, suppression ignorée: ${filePath}`);
        }
      } catch (error) {
        logError(`Erreur lors de la suppression du fichier ${filePath}`, error);
      }
    }

    await RapportsModel.findByIdAndDelete(_id);
    res.status(200).json({
      success: true,
      message: "Rapport et fichiers associés supprimés avec succès",
    });
  } catch (error) {
    logError("Erreur lors de la suppression d'un rapport", error);
    res.status(500).json({
      success: false,
      message: `Une erreur est survenue lors de la suppression du rapport: ${error.message}`,
    });
  }
}

export async function updateRapportFilesController(req, res) {
  const { name, extension, status, file } = req.body || {};
  const normalizedExtension = String(extension || "")
    .trim()
    .toLowerCase();

  let baseDir;
  if (status === 0) {
    baseDir = ensureDirExists(getWaitingDocumentsDir());
  } else if (status === 1 || status === 3) {
    baseDir = ensureDirExists(getValidatedDocumentsDir());
  } else {
    res.status(400).json({
      success: false,
      message: "Statut non valide. Utilisez 0 pour 'en attente' ou 1/3 pour 'validé'.",
      totalProcessed: 0,
      insertedCount: 0,
      errorCount: 1,
      successes: [],
      errors: [
        {
          file: name,
          error: "Statut non valide. Utilisez 0 pour 'en attente' ou 1/3 pour 'validé'.",
          type: "INVALID_STATUS",
        },
      ],
    });
    return;
  }

  try {
    const existingReport = await RapportsModel.findOne({ name });

    if (!existingReport) {
      res.status(404).json({
        success: false,
        message: "Rapport non trouvé dans la base de données.",
        totalProcessed: 1,
        insertedCount: 0,
        errorCount: 1,
        successes: [],
        errors: [
          { file: name, error: "Rapport non trouvé dans la base de données.", type: "NOT_FOUND" },
        ],
      });
      return;
    }

    const caller = await loadCallerUser(req);
    if (!(await canAccessRapport(caller, existingReport))) {
      res.status(404).json({
        success: false,
        message: "Rapport non trouvé dans la base de données.",
        totalProcessed: 1,
        insertedCount: 0,
        errorCount: 1,
        successes: [],
        errors: [
          { file: name, error: "Rapport non trouvé dans la base de données.", type: "NOT_FOUND" },
        ],
      });
      return;
    }

    if (!normalizeExtensions(existingReport.extensions).includes(normalizedExtension)) {
      res.status(400).json({
        success: false,
        message: `Le rapport n'a pas l'extension ${normalizedExtension}.`,
        totalProcessed: 1,
        insertedCount: 0,
        errorCount: 1,
        successes: [],
        errors: [
          {
            file: name,
            error: `Le rapport n'a pas l'extension ${normalizedExtension}.`,
            type: "EXTENSION_NOT_FOUND",
          },
        ],
      });
      return;
    }

    const originalPath = path.join(baseDir, `${name}.${normalizedExtension}`);
    const backupPath = path.join(baseDir, `${name}(old).${normalizedExtension}`);
    const sourcePdfPath = path.join(getAaSiteSourceDir(), `${name}.${normalizedExtension}`);
    const useSourceFile = fs.existsSync(sourcePdfPath);
    const backupDir = ensureDirExists(
      path.join(getAaSiteBackupRoot(), new Date().toISOString().replace(/:/g, "-")),
    );

    if (!fs.existsSync(originalPath) && !useSourceFile) {
      res.status(404).json({
        success: false,
        message: "Fichier physique non trouvé sur le serveur et dans AA SITE.",
        totalProcessed: 1,
        insertedCount: 0,
        errorCount: 1,
        successes: [],
        errors: [
          {
            file: name,
            error: "Fichier physique non trouvé sur le serveur et dans AA SITE.",
            type: "FILE_NOT_FOUND",
          },
        ],
      });
      return;
    }

    if (fs.existsSync(originalPath)) {
      fs.copyFileSync(originalPath, backupPath);
    }

    if (useSourceFile) {
      fs.copyFileSync(sourcePdfPath, originalPath);
      fs.copyFileSync(sourcePdfPath, path.join(backupDir, `${name}.${normalizedExtension}`));
      safeUnlink(sourcePdfPath);
    } else if (file) {
      const fileBuffer = Buffer.from(file, "base64");
      fs.writeFileSync(originalPath, fileBuffer);
    }

    if (fs.existsSync(originalPath)) {
      safeUnlink(backupPath);

      let formattedDate = existingReport.date;
      if (formattedDate) {
        const [year, month, day] = formattedDate.split("-");
        formattedDate = `${day}/${month}/${year}`;
      }

      res.status(200).json({
        success: true,
        message: "Fichier mis à jour avec succès.",
        totalProcessed: 1,
        insertedCount: 1,
        errorCount: 0,
        successes: [
          {
            file: name,
            adherent: existingReport.to,
            consultant: existingReport.from,
            date: formattedDate,
            category: existingReport.category,
            residency: existingReport.residency,
            localisation: existingReport.localisation,
            extensions: [normalizedExtension],
            _id: existingReport._id.toString(),
          },
        ],
        errors: [],
      });
      return;
    }

    if (fs.existsSync(backupPath)) {
      fs.copyFileSync(backupPath, originalPath);
      safeUnlink(backupPath);
    }

    throw new Error("Échec de l'écriture du fichier.");
  } catch (error) {
    logError(`Erreur lors de la mise à jour du fichier ${name}.${normalizedExtension}`, error);
    const backupPath = path.join(baseDir, `${name}(old).${normalizedExtension}`);
    const originalPath = path.join(baseDir, `${name}.${normalizedExtension}`);

    if (fs.existsSync(backupPath)) {
      try {
        fs.copyFileSync(backupPath, originalPath);
        safeUnlink(backupPath);
      } catch (restoreError) {
        logError("Échec de la restauration de la sauvegarde", restoreError);
      }
    }

    res.status(500).json({
      success: false,
      message: "Une erreur est survenue lors de la mise à jour du fichier.",
      totalProcessed: 1,
      insertedCount: 0,
      errorCount: 1,
      successes: [],
      errors: [{ file: name, error: error.message, type: "SYSTEM" }],
    });
  }
}
