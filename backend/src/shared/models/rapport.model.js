import { Schema, model } from "mongoose";

const rapportsSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      minlength: 3,
      maxlength: 100,
      unique: true,
      index: true,
    },
    category: { type: String },
    residency: { type: String },
    localisation: { type: String },
    status: {
      type: Number,
      required: true,
      enum: [0, 1, 2, 3, 4, 5, 6, 7, 8],
    },
    date: { type: String },
    date_email: { type: Date },
    date_relance_email: { type: Date },
    from: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    to: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    filepath: { type: String },
    extensions: [{ type: String }],
    errors: [{ type: String }],
    type: { type: String },
    prestataire: {
      type: Schema.Types.ObjectId,
      ref: "User",
      index: true,
    },
    // État du pré-remplissage des réserves (détection au scan, association
    // manuelle depuis la modale de validation, synchronisation par l'ETL).
    reserveDetected: { type: Boolean, default: false },
    reservePrestataireName: { type: String },
    reserveAdherentName: { type: String },
    reserveLines: { type: Number, default: 0 },
    reserveSyncStatus: {
      type: String,
      enum: ["none", "synced", "pending_association", "no_file", "error"],
      default: "none",
      index: true,
    },
    reserveSyncMessage: { type: String },
    reserveSyncedAt: { type: Date },
    // Date de la dernière tentative d'analyse du classeur (succès ou échec).
    // `null`/absent = rapport jamais analysé, cible du rattrapage automatique.
    reserveCheckedAt: { type: Date },
    updated: { type: Boolean },
  },
  {
    timestamps: true,
  },
);

export const RapportsModel = model("Rapports", rapportsSchema);
