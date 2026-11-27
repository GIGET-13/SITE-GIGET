import {
  VIAEDOMO_ONLY_ROLE,
  VIAEDOMO_ONLY_USERNAME_PREFIX,
  isValidUsernameForRole,
  normalizeUsernameForRole,
} from "../config/portal-access.config.js";
import { UserModel } from "../models/user.model.js";
import { serializeAdminUser } from "../serializers/adminUser.serializer.js";
import { saveUserImage } from "./userFile.service.js";
import { appendUserCredentialsToWorkbook } from "./userPasswordsWorkbook.service.js";
import { normalizeEmails, parseArrayField, parseObjectField } from "./userPayload.service.js";

export async function createUser(payload, file) {
  const username = String(payload.username || "");
  const password = String(payload.password || "");
  const role = String(payload.role || "");
  const initiale = payload.initiale ? String(payload.initiale) : undefined;
  const normalizedUsername = normalizeUsernameForRole(role, username);

  if (!isValidUsernameForRole(role, normalizedUsername)) {
    return {
      error: {
        status: 400,
        body: {
          message: `Les comptes ${VIAEDOMO_ONLY_ROLE} doivent commencer par ${VIAEDOMO_ONLY_USERNAME_PREFIX}`,
        },
      },
    };
  }

  const emails = normalizeEmails(payload.emails);
  const aliases = parseArrayField(payload.aliases);
  const termsAccepted = parseObjectField(payload.termsAccepted, {});
  const imageName = await saveUserImage(file);

  const user = new UserModel({
    username: normalizedUsername,
    password,
    role,
    initiale,
    emails,
    aliases,
    termsAccepted,
    image: imageName,
  });

  await user.save();

  await appendUserCredentialsToWorkbook({
    userId: user._id.toString(),
    username: normalizedUsername,
    password,
    role,
  });

  const serializedUser = await serializeAdminUser(user);
  const { password: _password, ...userResponse } = serializedUser;

  return { user: userResponse };
}
