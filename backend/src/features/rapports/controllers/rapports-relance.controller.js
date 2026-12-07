import { resolveRequestIdentity } from "#features/users/auth/middlewares/apiAuth.middleware";
import { UserModel } from "#features/users/models/user.model";
import { RELANCE_DELAY_DAYS } from "#shared/config/relance.config";
import { EmailsModel } from "#shared/models/email.model";
import { EmailsTemplateModel } from "#shared/models/emailTemplate.model";
import { RapportsModel } from "#shared/models/rapport.model";
import { createEmailTransporter } from "#shared/services/emailTransport.service";
import { logError } from "#shared/utils/logger/log";
import {
  applyRapportTemplate,
  buildConsultantErrorsHtml,
  buildRapportEmailAttachments,
  escapeHtml,
} from "../services/rapports-email-builder.service.js";
import { canAccessRapport } from "../services/rapportsQuery.service.js";
import { addDays } from "../utils/rapports-date.utils.js";

const MAIL_FROM = "contact@giget.fr";
const RELANCE_TEMPLATE_BUTTON = "ERREURS CONSULTANT";

async function loadCallerUser(req) {
  const identity = resolveRequestIdentity(req);
  if (identity.source === "none") return null;
  if (identity.user) return identity.user;
  if (identity.userId) {
    try {
      const found = await UserModel.findById(identity.userId).lean();
      if (found) return found;
    } catch {}
  }
  if (identity.role) {
    return {
      _id: identity.userId || null,
      role: identity.role,
      username: identity.username || null,
      aliases: [],
    };
  }
  return null;
}

export async function changeRapportRelanceController(req, res) {
  try {
    // Adresses : `POST /api/rapports/:id/relance` (canonique) et
    // `POST /api/rapports/change-relance` (alias historique, `_id` au corps).
    const { date_relance_email } = req.body || {};
    const _id = req.params.id || req.body?._id;
    const rapport = await RapportsModel.findById(_id);

    if (!rapport) {
      res.status(404).json({ success: false, message: "Rapport non trouvé" });
      return;
    }

    const caller = await loadCallerUser(req);
    if (!(await canAccessRapport(caller, rapport))) {
      res.status(404).json({ success: false, message: "Rapport non trouvé" });
      return;
    }

    const updateOperation =
      date_relance_email === null
        ? { $unset: { date_relance_email: "" } }
        : { $set: { date_relance_email: new Date(date_relance_email) } };

    await RapportsModel.updateOne({ _id }, updateOperation);
    const updatedRapport = await RapportsModel.findById(_id);

    res.status(200).json({
      success: true,
      message:
        date_relance_email === null
          ? "La date de relance a été supprimée avec succès"
          : "La date de relance a été mise à jour avec succès",
      rapport: {
        _id: updatedRapport._id,
        name: updatedRapport.name,
        date_relance_email: updatedRapport.date_relance_email || null,
      },
    });
  } catch (error) {
    logError("Erreur lors de la modification de la date de relance", error);
    res.status(500).json({
      success: false,
      message: `Une erreur est survenue: ${error.message}`,
    });
  }
}

export async function sendRapportRelanceController(req, res) {
  try {
    // Adresses : `POST /api/rapports/:id/relance/send` (canonique) et
    // `POST /api/rapports/send-relance` (alias historique, `rapportId` au corps).
    const rapportId = req.params.id || req.body?.rapportId;

    if (!rapportId) {
      res.status(400).json({ success: false, message: "rapportId est requis" });
      return;
    }

    const rapport = await RapportsModel.findById(rapportId)
      .select("_id name date errors extensions filepath from to status residency localisation")
      .lean();

    if (!rapport) {
      res.status(404).json({ success: false, message: "Rapport non trouvé" });
      return;
    }

    const caller = await loadCallerUser(req);
    if (!(await canAccessRapport(caller, rapport))) {
      res.status(404).json({ success: false, message: "Rapport non trouvé" });
      return;
    }

    const consultant = await UserModel.findById(rapport.from).select("username emails").lean();

    if (!consultant) {
      res.status(404).json({ success: false, message: "Consultant non trouvé" });
      return;
    }

    const consultantEmails = (Array.isArray(consultant.emails) ? consultant.emails : [])
      .map((email) => String(email || "").trim())
      .filter(Boolean);

    if (consultantEmails.length === 0) {
      res
        .status(400)
        .json({ success: false, message: "Aucune adresse email consultant disponible" });
      return;
    }

    const adherent = rapport.to
      ? await UserModel.findById(rapport.to).select("_id username").lean()
      : null;

    const template = await EmailsTemplateModel.findOne({ button: RELANCE_TEMPLATE_BUTTON }).lean();
    const subject = template?.title_singular
      ? applyRapportTemplate(template.title_singular, rapport)
      : `Relance rapport consultant - ${rapport.name}`;
    const body = template?.content_singular
      ? applyRapportTemplate(template.content_singular, rapport)
      : `<p>Bonjour,</p><p>Merci de corriger le rapport suivant : <strong>${escapeHtml(
          rapport.name,
        )}</strong>.</p>${buildConsultantErrorsHtml(rapport.errors)}`;

    const { mailerAttachments, savedAttachments } = await buildRapportEmailAttachments(rapport);
    const transporter = createEmailTransporter();

    await transporter.sendMail({
      from: MAIL_FROM,
      to: consultantEmails.join(","),
      subject,
      html: body,
      attachments: mailerAttachments,
    });

    const currentDate = new Date();
    const nextRelanceDate = addDays(currentDate, RELANCE_DELAY_DAYS);

    const email = await EmailsModel.create({
      from: MAIL_FROM,
      to: consultantEmails.join(","),
      subject,
      body,
      attachments: savedAttachments,
      cc: "",
      type: "Rapports consultants",
      adherent_id: adherent?._id,
      createdAt: currentDate,
      updatedAt: currentDate,
    });

    await RapportsModel.updateOne(
      { _id: rapportId },
      {
        $set: {
          status: 8,
          date_email: currentDate,
          date_relance_email: nextRelanceDate,
        },
      },
    );

    res.status(200).json({
      success: true,
      message: "Relance envoyée avec succès",
      email: {
        _id: email._id,
      },
      rapport: {
        _id: rapportId,
        status: 8,
        date_email: currentDate,
        date_relance_email: nextRelanceDate,
      },
    });
  } catch (error) {
    logError("Erreur lors de l'envoi de la relance consultant", error);
    res.status(500).json({
      success: false,
      message: `Une erreur est survenue lors de l'envoi de la relance: ${error.message}`,
    });
  }
}
