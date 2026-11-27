import mongoose from "mongoose";
import { RapportsModel } from "#shared/models/rapport.model";
import { ReservesModel } from "../models/reserve.model.js";

const RAPPORTS_COLLECTION = RapportsModel.collection.name;

export async function listReservesByPrestataireController(req, res, next) {
  const { id } = req.body || {};

  if (!id) {
    return res.status(400).json({
      success: false,
      message: "ID du prestataire requis.",
    });
  }

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      success: false,
      message: "ID du prestataire invalide.",
    });
  }

  try {
    const prestataireId = new mongoose.Types.ObjectId(id);
    const reserves = await ReservesModel.aggregate([
      {
        $match: {
          prestataire: prestataireId,
        },
      },
      {
        $addFields: {
          rapportObjectId: {
            $convert: {
              input: "$rapport",
              to: "objectId",
              onError: null,
              onNull: null,
            },
          },
        },
      },
      {
        $lookup: {
          from: RAPPORTS_COLLECTION,
          localField: "rapportObjectId",
          foreignField: "_id",
          as: "rapportData",
        },
      },
      {
        $unwind: {
          path: "$rapportData",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $project: {
          _id: 1,
          rapport: 1,
          prestataire: 1,
          adherent: 1,
          typeDeDiag: 1,
          exercice: 1,
          dateVisite: 1,
          nomPrestataire: 1,
          bailleur: 1,
          designation: 1,
          adresse: 1,
          suiteAdresse: 1,
          ville: 1,
          cp: 1,
          numInstallation: 1,
          idRapport: 1,
          idOnglets: 1,
          idLigneRapp: 1,
          reservesContrat: 1,
          reservesProprietaire: 1,
          createdAt: 1,
          updatedAt: 1,
          residency: {
            $ifNull: ["$rapportData.residency", null],
          },
          localisation: {
            $ifNull: ["$rapportData.localisation", null],
          },
        },
      },
    ]);

    return res.status(200).json({
      success: true,
      reserves,
    });
  } catch (error) {
    req.log?.error?.(`Erreur lors de la récupération des réserves prestataire: ${error.message}`);
    return next(error);
  }
}
