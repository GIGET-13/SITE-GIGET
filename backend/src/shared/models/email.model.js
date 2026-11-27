import { Schema, model } from "mongoose";

const attachmentSchema = new Schema({
  filename: String,
  path: String,
  contentType: String,
});

const emailSchema = new Schema(
  {
    from: {
      type: String,
      required: true,
    },
    to: {
      type: String,
      required: true,
    },
    subject: {
      type: String,
      required: true,
    },
    body: {
      type: String,
      required: true,
    },
    attachments: [attachmentSchema],
    cc: {
      type: String,
    },
    type: {
      type: String,
      required: true,
    },
    adherent_id: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
  },
  { timestamps: true },
);

export const EmailsModel = model("Email", emailSchema);
