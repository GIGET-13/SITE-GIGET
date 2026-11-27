import bcrypt from "bcryptjs";
import { UserModel } from "#features/users/models/user.model";
import { signAccessToken, signRefreshToken } from "../tokens/jwt.service.js";

const ACCESS_EXPIRES_IN_SECONDS = 86400;
const REFRESH_EXPIRES_IN_SECONDS = 604800;

export async function loginUser(username, password) {
  const user = await UserModel.findOne({ username });

  if (!user || !(await bcrypt.compare(password, user.password))) {
    return null;
  }

  return {
    accessToken: signAccessToken(user),
    refreshToken: signRefreshToken(user),
    refreshExpiresIn: REFRESH_EXPIRES_IN_SECONDS,
    expiresIn: ACCESS_EXPIRES_IN_SECONDS,
    role: user.role,
    _id: user._id,
    username: user.username,
    emails: user.emails,
    termsAccepted: user.termsAccepted,
  };
}
