import { UserModel } from "../models/user.model.js";
import { serializeAdminUsers } from "../serializers/adminUser.serializer.js";

export async function listUsers() {
  const users = await UserModel.find({});
  return serializeAdminUsers(users);
}
