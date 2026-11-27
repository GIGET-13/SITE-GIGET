import { UserModel } from "../models/user.model.js";

export async function listUsersEmailsByRole() {
  const users = await UserModel.find(
    {},
    {
      _id: 1,
      username: 1,
      emails: 1,
      initiale: 1,
      role: 1,
    },
  );

  return users.reduce((accumulator, user) => {
    if (!accumulator[user.role]) {
      accumulator[user.role] = [];
    }

    accumulator[user.role].push({
      _id: user._id,
      username: user.username,
      emails: user.emails,
      ...(user.initiale ? { initiale: user.initiale } : {}),
    });

    return accumulator;
  }, {});
}
