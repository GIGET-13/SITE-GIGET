import mongoose from "mongoose";

const emailsTemplateSchema = new mongoose.Schema(
  {
    button: { type: String, required: true },
    title_singular: { type: String, required: true },
    title_plural: { type: String, required: true },
    content_singular: { type: String, required: true },
    content_plural: { type: String, required: true },
  },
  {
    timestamps: true,
  },
);

export const EmailsTemplateModel = mongoose.model("EmailsTemplate", emailsTemplateSchema);
