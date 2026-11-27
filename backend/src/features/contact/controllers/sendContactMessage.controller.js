import { createEmailTransporter } from "#shared/services/emailTransport.service";

const MIN_SUBMIT_DELAY_MS = 3000;

export async function sendContactMessageController(req, res) {
  const {
    name = "",
    phone = "",
    email = "",
    message = "",
    website = "",
    elapsedMs,
  } = req.body || {};

  const isHoneypotFilled = String(website).trim().length > 0;
  const elapsed = Number(elapsedMs);
  const isTooFast = !Number.isFinite(elapsed) || elapsed < MIN_SUBMIT_DELAY_MS;

  if (isHoneypotFilled || isTooFast) {
    console.warn(
      `[contact] Soumission ignorée silencieusement (honeypot rempli: ${isHoneypotFilled}, délai: ${Number.isFinite(elapsed) ? `${elapsed}ms` : "invalide"}).`,
    );
    return res.status(200).json({
      success: true,
      message: "Email envoyé avec succès",
    });
  }

  const normalizedName = String(name).trim();
  const normalizedPhone = String(phone).trim();
  const normalizedEmail = String(email).trim();
  const normalizedMessage = String(message).trim();

  if (!normalizedName || !normalizedPhone || !normalizedEmail || !normalizedMessage) {
    return res.status(400).json({
      success: false,
      message: "Les champs name, phone, email et message sont requis.",
    });
  }

  if (normalizedName.length > 100) {
    return res.status(400).json({
      success: false,
      message: "Le champ name dépasse la limite de 100 caractères.",
    });
  }

  if (normalizedPhone.length > 20) {
    return res.status(400).json({
      success: false,
      message: "Le champ phone dépasse la limite de 20 caractères.",
    });
  }

  if (normalizedEmail.length > 150) {
    return res.status(400).json({
      success: false,
      message: "Le champ email dépasse la limite de 150 caractères.",
    });
  }

  if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
    return res.status(400).json({
      success: false,
      message: "L'adresse email est invalide.",
    });
  }

  if (normalizedMessage.length > 5000) {
    return res.status(400).json({
      success: false,
      message: "Le champ message dépasse la limite de 5000 caractères.",
    });
  }

  try {
    const escapedName = String(normalizedName)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
    const escapedPhone = String(normalizedPhone)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
    const escapedEmail = String(normalizedEmail)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
    const escapedMessage = String(normalizedMessage)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;")
      .replace(/\n/g, "<br>");

    const html = `
      <div style="font-family: Arial, sans-serif; color: #333;">
        <h2 style="color: #800020;">Nouvelle demande de contact (GIGET)</h2>
        <p><strong>Nom :</strong> ${escapedName}</p>
        <p><strong>Téléphone :</strong> ${escapedPhone}</p>
        <p><strong>Email :</strong> <a href="mailto:${escapedEmail}">${escapedEmail}</a></p>
        <hr style="border: 1px solid #ccc; margin: 20px 0;" />
        <p><strong>Message :</strong></p>
        <div style="background-color: #f9f9f9; padding: 15px; border-radius: 5px;">
          ${escapedMessage}
        </div>
      </div>
    `;

    const transporter = createEmailTransporter();
    await transporter.sendMail({
      from: '"Contact GIGET" <contact@giget.fr>',
      to: "contact@giget.fr",
      replyTo: normalizedEmail,
      subject: `Nouveau message de ${normalizedName} via le formulaire de contact`,
      html,
    });

    return res.status(200).json({
      success: true,
      message: "Email envoyé avec succès",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Une erreur est survenue: ${error.message}`,
    });
  }
}
