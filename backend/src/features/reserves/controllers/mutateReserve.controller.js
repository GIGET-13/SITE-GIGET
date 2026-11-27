import mongoose from "mongoose";
import { ReservesModel } from "../models/reserve.model.js";
import { saveReservePhoto } from "../services/reserveFiles.service.js";

const MAX_CONTRAT_DELAY_DAYS = 56;

function normalizeString(value) {
  return String(value || "").trim();
}

function normalizeNullableDate(value) {
  if (!value) {
    return null;
  }

  const parsedDate = value instanceof Date ? value : new Date(value);
  return Number.isNaN(parsedDate.getTime()) ? null : parsedDate;
}

function normalizeBoolean(value, fallback = false) {
  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value === "string") {
    return value.toLowerCase() === "true";
  }

  return fallback;
}

function normalizeNumber(value) {
  if (value === "" || value === null || value === undefined) {
    return 0;
  }

  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : 0;
}

function normalizePhotoEntries(entries = []) {
  return [
    ...new Set(
      (Array.isArray(entries) ? entries : [])
        .map((entry) => {
          if (typeof entry === "string") {
            return entry.trim();
          }

          if (entry && typeof entry === "object") {
            return normalizeString(entry.url || entry.path || entry.name);
          }

          return "";
        })
        .filter((entry) => entry.startsWith("/documents/") || entry.startsWith("http")),
    ),
  ];
}

function toUtcStartOfDay(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function calculateElapsedDays(startDate, endDate) {
  const start = toUtcStartOfDay(startDate);
  const end = toUtcStartOfDay(endDate);
  return Math.max(0, Math.round((end.getTime() - start.getTime()) / 86400000));
}

function buildContratMetrics(dateVisite, leveeLe) {
  if (!dateVisite) {
    return {
      nbJoursLevee: 0,
      leveeDansDelais: false,
      horsDelais: false,
      nonLeveeEncoreDansDelais: false,
      nonLeveeHorsDelais: false,
      nbJoursRetard: 0,
    };
  }

  if (leveeLe) {
    const nbJoursLevee = calculateElapsedDays(dateVisite, leveeLe);
    const horsDelais = nbJoursLevee > MAX_CONTRAT_DELAY_DAYS;
    return {
      nbJoursLevee,
      leveeDansDelais: !horsDelais,
      horsDelais,
      nonLeveeEncoreDansDelais: false,
      nonLeveeHorsDelais: false,
      nbJoursRetard: horsDelais ? nbJoursLevee - MAX_CONTRAT_DELAY_DAYS : 0,
    };
  }

  const nbJoursEcoules = calculateElapsedDays(dateVisite, new Date());
  const nonLeveeHorsDelais = nbJoursEcoules > MAX_CONTRAT_DELAY_DAYS;
  return {
    nbJoursLevee: 0,
    leveeDansDelais: false,
    horsDelais: false,
    nonLeveeEncoreDansDelais: !nonLeveeHorsDelais,
    nonLeveeHorsDelais,
    nbJoursRetard: nonLeveeHorsDelais ? nbJoursEcoules - MAX_CONTRAT_DELAY_DAYS : 0,
  };
}

function buildContratPayload(entries, dateVisite) {
  return (Array.isArray(entries) ? entries : []).map((entry) => {
    const leveeLe = normalizeNullableDate(entry?.leveeLe);
    return {
      description: normalizeString(entry?.description),
      priorite: normalizeString(entry?.priorite),
      echeance: normalizeNullableDate(entry?.echeance),
      leveeLe,
      commentairePrestataire: normalizeString(entry?.commentairePrestataire),
      photo: normalizePhotoEntries(entry?.photo),
      mailEnvoye: normalizeBoolean(entry?.mailEnvoye, false),
      ...buildContratMetrics(dateVisite, leveeLe),
    };
  });
}

function buildProprietairePayload(entries) {
  return (Array.isArray(entries) ? entries : []).map((entry) => ({
    description: normalizeString(entry?.description),
    devisEmisLe: normalizeNullableDate(entry?.devisEmisLe),
    numDevis: normalizeString(entry?.numDevis),
    montantHT: normalizeNumber(entry?.montantHT),
    photo: normalizePhotoEntries(entry?.photo),
    mailEnvoye: normalizeBoolean(entry?.mailEnvoye, false),
  }));
}

export async function updateReserveController(req, res, next) {
  const { id: reserveId } = req.params;

  if (!mongoose.Types.ObjectId.isValid(reserveId)) {
    return res.status(400).json({ success: false, message: "ID de réserve invalide." });
  }

  try {
    const reserve = await ReservesModel.findById(reserveId);
    if (!reserve) {
      return res.status(404).json({ success: false, message: "Réserve non trouvée." });
    }

    const dateVisite = normalizeNullableDate(reserve.dateVisite);
    const { contrat, proprietaire } = req.body || {};

    if (contrat !== undefined) {
      reserve.reservesContrat = buildContratPayload(contrat, dateVisite);
    }

    if (proprietaire !== undefined) {
      reserve.reservesProprietaire = buildProprietairePayload(proprietaire);
    }

    await reserve.save();

    return res.status(200).json({
      success: true,
      message: "Réserve mise à jour avec succès.",
      reserve,
    });
  } catch (error) {
    req.log?.error?.(`Erreur lors de la mise à jour de la réserve: ${error.message}`);
    return next(error);
  }
}

export async function uploadReservePhotoController(req, res, next) {
  const { reserveId = "", reserveType = "" } = req.body || {};

  if (!mongoose.Types.ObjectId.isValid(reserveId)) {
    return res.status(400).json({ success: false, message: "ID de réserve invalide." });
  }

  if (!["contrat", "proprietaire"].includes(reserveType)) {
    return res.status(400).json({ success: false, message: "Type de réserve invalide." });
  }

  if (!req.file) {
    return res.status(400).json({ success: false, message: "Aucun fichier photo reçu." });
  }

  try {
    const reserve = await ReservesModel.findById(reserveId).select("_id").lean();
    if (!reserve) {
      return res.status(404).json({ success: false, message: "Réserve non trouvée." });
    }

    const photoPath = await saveReservePhoto({
      reserveId,
      reserveType,
      file: req.file,
    });

    return res.status(200).json({
      success: true,
      message: "Photo téléchargée avec succès.",
      photoPath,
    });
  } catch (error) {
    const statusCode = error?.statusCode || 500;
    if (statusCode >= 500) {
      req.log?.error?.(`Erreur lors de l'upload de photo de réserve: ${error.message}`);
    }

    return res.status(statusCode).json({
      success: false,
      message: error.message || "Erreur lors de l'upload de la photo.",
    });
  }
}
