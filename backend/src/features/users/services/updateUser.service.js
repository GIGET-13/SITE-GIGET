import bcrypt from "bcryptjs";
import {
  VIAEDOMO_ONLY_ROLE,
  VIAEDOMO_ONLY_USERNAME_PREFIX,
  isValidUsernameForRole,
  normalizeUsernameForRole,
} from "../config/portal-access.config.js";
import { UserModel } from "../models/user.model.js";
import { serializeAdminUser } from "../serializers/adminUser.serializer.js";
import { replaceUserImage } from "./userFile.service.js";
import { updateUserCredentialsInWorkbook } from "./userPasswordsWorkbook.service.js";
import { normalizeEmails, parseArrayField } from "./userPayload.service.js";

export async function updateUser(payload, file) {
  const userId = String(payload._id || "").trim();
  const user = await UserModel.findById(userId);

  if (!user) {
    return {
      error: {
        status: 404,
        body: { message: "Utilisateur non trouvé." },
      },
    };
  }

  const role = payload.role ? String(payload.role) : user.role;
  const username = payload.username ? String(payload.username) : user.username;
  const targetUsername = normalizeUsernameForRole(role, username);

  if (!isValidUsernameForRole(role, targetUsername)) {
    return {
      error: {
        status: 400,
        body: {
          message: `Les comptes ${VIAEDOMO_ONLY_ROLE} doivent commencer par ${VIAEDOMO_ONLY_USERNAME_PREFIX}`,
        },
      },
    };
  }

  const updateData = {};
  const workbookUpdates = {};

  if (payload.username || role === VIAEDOMO_ONLY_ROLE) {
    updateData.username = targetUsername;
    workbookUpdates.username = targetUsername;
  }

  if (payload.role) {
    updateData.role = role;
    workbookUpdates.role = role;
  }

  if (payload.emails !== undefined) {
    // ⚠️ L'ancien backend écrivait les emails tels quels : Mongoose rejetait
    // l'ensemble de la mise à jour (500 visible) dès qu'une adresse était
    // invalide. Filtrer silencieusement ferait pire — un 200 « mis à jour »
    // alors que la modification demandée a été perdue. On refuse donc
    // explicitement, sans écriture partielle.
    const rawEmails = parseArrayField(payload.emails);
    const emails = normalizeEmails(payload.emails);
    const rejectedEmails = rawEmails.filter((email) => !emails.includes(email));

    if (rejectedEmails.length > 0) {
      return {
        error: {
          status: 400,
          body: {
            message: `Adresse(s) email invalide(s) : ${rejectedEmails.join(", ")}`,
          },
        },
      };
    }

    if (emails.length > 0) {
      updateData.emails = emails;
    }
  }

  if (payload.aliases !== undefined) {
    updateData.aliases = parseArrayField(payload.aliases);
  }

  if (payload.initiale) {
    updateData.initiale = String(payload.initiale);
  }

  if (file) {
    updateData.image = await replaceUserImage(user.image, file);
  }

  if (payload.password) {
    const password = String(payload.password);
    const salt = await bcrypt.genSalt(10);
    updateData.password = await bcrypt.hash(password, salt);
    workbookUpdates.password = password;
  }

  if (Object.keys(workbookUpdates).length > 0) {
    await updateUserCredentialsInWorkbook(userId, workbookUpdates);
  }

  const updatedUser = await UserModel.findByIdAndUpdate(userId, updateData, {
    new: true,
    runValidators: true,
  });

  const serializedUser = await serializeAdminUser(updatedUser);
  const { password: _password, ...userResponse } = serializedUser;

  return {
    message: "Utilisateur mis à jour avec succès",
    user: userResponse,
  };
}
