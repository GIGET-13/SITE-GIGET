import fs from "node:fs";
import path from "node:path";
import { config } from "#config/env/env.config";
import { UserModel } from "#features/users/models/user.model";
import { createSavedAttachment } from "#shared/attachments/attachments.service";
import { RELANCE_DELAY_DAYS } from "#shared/config/relance.config";
import { EmailsModel } from "#shared/models/email.model";
import { RapportsModel } from "#shared/models/rapport.model";
import { createEmailTransporter } from "#shared/services/emailTransport.service";
import { resolveStoredRapportDirectory } from "#shared/services/rapportPaths.service";

export { createSavedAttachment };

const MAIL_FROM = "contact@giget.fr";

export async function sendEmail(payload) {
  const {
    to = [],
    cc = [],
    subject,
    content,
    attachments = [],
    uploadedFiles = [],
    status,
    type,
    adherent,
  } = payload;

  const user = await UserModel.findOne({ username: adherent });
  if (!user) {
    return {
      error: {
        status: 404,
        body: {
          success: false,
          message: "Adhérent non trouvé",
        },
      },
    };
  }

  const emailAttachments = [];
  const savedAttachments = [];

  for (const attachment of attachments) {
    const rapport = await RapportsModel.findById(attachment._id);
    if (!rapport?.name || !rapport?.filepath) {
      continue;
    }

    const rapportDir = resolveStoredRapportDirectory(rapport.filepath);

    for (const [extension, extensionData] of Object.entries(attachment.extensions || {})) {
      if (!extensionData?.toSend) {
        continue;
      }

      const filename = `${rapport.name}.${extension}`;
      const filePath = path.join(rapportDir, filename);

      if (!fs.existsSync(filePath)) {
        continue;
      }

      emailAttachments.push({
        filename,
        content: fs.createReadStream(filePath),
      });

      savedAttachments.push(
        createSavedAttachment({
          filename,
          contentType:
            extension === "pdf"
              ? "application/pdf"
              : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          rapportId: attachment._id,
        }),
      );
    }
  }

  for (const uploadedFile of uploadedFiles) {
    if (!uploadedFile?.filename || !uploadedFile?.content) {
      continue;
    }

    const fileBuffer = Buffer.from(uploadedFile.content, "base64");
    const contentType = uploadedFile.contentType || "application/octet-stream";

    emailAttachments.push({
      filename: uploadedFile.filename,
      content: fileBuffer,
      contentType,
    });

    savedAttachments.push(
      createSavedAttachment({
        filename: uploadedFile.filename,
        contentType,
      }),
    );
  }

  const transporter = createEmailTransporter();

  await transporter.sendMail({
    from: MAIL_FROM,
    to: to.join(","),
    cc: cc.join(","),
    subject,
    html: content,
    attachments: emailAttachments,
  });

  const currentDate = new Date();

  const email = await EmailsModel.create({
    from: MAIL_FROM,
    to: to.join(","),
    subject,
    body: content,
    attachments: savedAttachments,
    cc: cc.join(","),
    type,
    adherent_id: user._id,
    createdAt: currentDate,
    updatedAt: currentDate,
  });

  const rapportIds = attachments.map((attachment) => attachment._id);
  const newStatus = status === 1 ? 3 : status === 7 ? 8 : status;
  const updateFields = {
    status: newStatus,
    date_email: currentDate,
  };

  if (type === "Rapports adhérents" || type === "Rapports consultants") {
    const relanceDate = new Date(currentDate);
    relanceDate.setDate(relanceDate.getDate() + RELANCE_DELAY_DAYS);
    updateFields.date_relance_email = relanceDate;
  }

  if (rapportIds.length > 0) {
    await RapportsModel.updateMany({ _id: { $in: rapportIds } }, { $set: updateFields });
  }

  return {
    success: true,
    message: "Email envoyé avec succès",
    email: {
      _id: email._id,
    },
  };
}
