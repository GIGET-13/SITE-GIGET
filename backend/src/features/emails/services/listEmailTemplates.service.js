import { EmailsTemplateModel } from "#shared/models/emailTemplate.model";

export async function listEmailTemplates() {
  return EmailsTemplateModel.find().sort({ createdAt: -1 });
}
