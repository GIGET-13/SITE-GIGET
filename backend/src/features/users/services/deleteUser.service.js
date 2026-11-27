import { UserModel } from "../models/user.model.js";
import { deleteUserImage } from "./userFile.service.js";
import { deleteUserCredentialsFromWorkbook } from "./userPasswordsWorkbook.service.js";

export async function deleteUserById(userId) {
  const user = await UserModel.findById(userId);

  if (!user) {
    return null;
  }

  await UserModel.findByIdAndDelete(userId);

  await Promise.allSettled([
    deleteUserCredentialsFromWorkbook(userId),
    deleteUserImage(user.image),
  ]);

  return user;
}
