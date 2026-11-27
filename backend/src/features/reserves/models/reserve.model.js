import { Schema, model } from "mongoose";

const reserveSchema = new Schema(
  {
    rapport: { type: Schema.Types.ObjectId, ref: "Rapports", required: true },
    prestataire: { type: Schema.Types.ObjectId, ref: "User", required: true },
    adherent: { type: Schema.Types.ObjectId, ref: "User", required: true },
    typeDeDiag: { type: String },
    exercice: { type: String },
    dateVisite: { type: Date },
    nomPrestataire: { type: String },
    bailleur: { type: String },
    designation: { type: String },
    adresse: { type: String },
    suiteAdresse: { type: String },
    ville: { type: String },
    cp: { type: String },
    numInstallation: { type: String },
    idRapport: { type: Number },
    idOnglets: { type: Number },
    idLigneRapp: { type: Number },
    reservesContrat: [
      {
        description: { type: String, required: true },
        leveeLe: { type: Date },
        priorite: { type: String },
        echeance: { type: Date },
        commentairePrestataire: { type: String },
        nbJoursLevee: { type: Number },
        leveeDansDelais: { type: Boolean },
        horsDelais: { type: Boolean },
        nonLeveeEncoreDansDelais: { type: Boolean },
        nonLeveeHorsDelais: { type: Boolean },
        nbJoursRetard: { type: Number },
        photo: [{ type: String }],
        mailEnvoye: { type: Boolean, default: false },
      },
    ],
    reservesProprietaire: [
      {
        description: { type: String, required: true },
        devisEmisLe: { type: Date },
        numDevis: { type: String },
        montantHT: { type: Number },
        photo: [{ type: String }],
        mailEnvoye: { type: Boolean, default: false },
      },
    ],
  },
  {
    timestamps: true,
  },
);

export const ReservesModel = model("Reserves", reserveSchema);
