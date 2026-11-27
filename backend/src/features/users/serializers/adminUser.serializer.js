import { buildUserImageBase64 } from "../services/userImage.service.js";

export async function serializeAdminUser(user) {
  const userObject = typeof user.toObject === "function" ? user.toObject() : { ...user };
  const { password: _password, ...safeUser } = userObject;
  safeUser.imageBase64 = await buildUserImageBase64(safeUser.image);
  return safeUser;
}

export async function serializeAdminUsers(users) {
  return Promise.all(users.map((user) => serializeAdminUser(user)));
}
