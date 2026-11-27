import mongoose from "mongoose";
import { UserModel } from "#features/users/models/user.model";
import { RapportsModel } from "#shared/models/rapport.model";
import { logError } from "#shared/utils/logger/log";
import { extractReserveFromRapport } from "../services/extractReserveFromRapport.service.js";
import { normalizeMatchKey } from "../services/reserveUserResolver.service.js";

const PRESTATAIRE_ROLES = new Set(["Prestataire", "Sous-Prestataire"]);

function normalizeAliasList(value) {
  if (Array.isArray(value)) {
    return value.map((entry) => String(entry || "").trim()).filter(Boolean);
  }

  if (typeof value === "string" && value.trim()) {
    return [value.trim()];
  }

  return [];
}

/**
 * Ajoute des alias à un compte (dédupliqués, insensibles à la casse/accents).
 *
 * @param {object} user
 * @param {string[]} values
 * @returns {Promise<string[]>} Alias réellement ajoutés.
 */
async function appendAliases(user, values) {
  const known = new Map((user.aliases || []).map((alias) => [normalizeMatchKey(alias), alias]));
  const usernameKey = normalizeMatchKey(user.username);
  const added = [];

  for (const value of values) {
    const key = normalizeMatchKey(value);
    if (!key || key === usernameKey || known.has(key)) {
      continue;
    }
    known.set(key, value);
    added.push(value);
  }

  if (added.length > 0) {
    user.aliases = [...known.values()];
    await user.save();
  }

  return added;
}

/**
 * Associe un rapport à un prestataire et un adhérent, ajoute les alias demandés
 * puis (re)synchronise les réserves. Utilisé par la modale de validation des
 * rapports en attente lorsqu'une réserve n'a pas pu être rattachée au scan.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 */
export async function associateReserveController(req, res) {
  const { rapportId, prestataireId, adherentId, aliases } = req.body || {};

  if (!mongoose.Types.ObjectId.isValid(String(rapportId || ""))) {
    res.status(400).json({ success: false, message: "Identifiant de rapport invalide." });
    return;
  }
  if (!mongoose.Types.ObjectId.isValid(String(prestataireId || ""))) {
    res.status(400).json({ success: false, message: "Prestataire requis." });
    return;
  }
  if (!mongoose.Types.ObjectId.isValid(String(adherentId || ""))) {
    res.status(400).json({ success: false, message: "Adhérent requis." });
    return;
  }

  try {
    const [prestataire, adherent, rapport] = await Promise.all([
      UserModel.findById(prestataireId).select("_id username role aliases"),
      UserModel.findById(adherentId).select("_id username role aliases"),
      RapportsModel.findById(rapportId),
    ]);

    if (!rapport) {
      res.status(404).json({ success: false, message: "Rapport non trouvé." });
      return;
    }
    if (!prestataire || !PRESTATAIRE_ROLES.has(prestataire.role)) {
      res
        .status(400)
        .json({ success: false, message: "Le compte sélectionné n'est pas un prestataire." });
      return;
    }
    if (!adherent || adherent.role !== "Adhérent") {
      res
        .status(400)
        .json({ success: false, message: "Le compte sélectionné n'est pas un adhérent." });
      return;
    }

    const requestedAliases = aliases && typeof aliases === "object" ? aliases : {};
    const aliasesAdded = {
      prestataire: await appendAliases(
        prestataire,
        normalizeAliasList(requestedAliases.prestataire),
      ),
      adherent: await appendAliases(adherent, normalizeAliasList(requestedAliases.adherent)),
    };

    rapport.prestataire = prestataire._id;
    rapport.to = adherent._id;
    await rapport.save();

    const extraction = await extractReserveFromRapport(rapport.toObject(), { force: true });
    const updated = await RapportsModel.findById(rapportId).lean();

    res.status(200).json({
      success: true,
      message: "Réserve associée et synchronisée.",
      aliasesAdded,
      reserve: {
        status: extraction.status,
        _id: extraction.reserve?._id ? String(extraction.reserve._id) : null,
        lines: extraction.detected.lignes,
      },
      rapport: {
        _id: String(updated._id),
        reserveDetected: updated.reserveDetected === true,
        reserveSyncStatus: updated.reserveSyncStatus || "none",
        reserveSyncMessage: updated.reserveSyncMessage || null,
        reservePrestataireName: updated.reservePrestataireName || null,
        reserveAdherentName: updated.reserveAdherentName || null,
        reserveLines: updated.reserveLines || 0,
        prestataire: updated.prestataire ? String(updated.prestataire) : null,
        to: updated.to ? String(updated.to) : null,
      },
    });
  } catch (error_) {
    logError("Erreur lors de l'association d'une réserve", error_);
    res.status(500).json({
      success: false,
      message: "Erreur lors de l'association de la réserve.",
    });
  }
}
