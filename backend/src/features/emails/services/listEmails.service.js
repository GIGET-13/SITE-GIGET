import { EmailsModel } from "#shared/models/email.model";

export async function listEmails() {
  return EmailsModel.find()
    .select("-body")
    .sort({ createdAt: -1 })
    .populate("adherent_id", "username");
}
