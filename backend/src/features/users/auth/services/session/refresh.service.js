import { UserModel } from "#features/users/models/user.model";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../tokens/jwt.service.js";

const ACCESS_EXPIRES_IN_SECONDS = 86400;
const REFRESH_EXPIRES_IN_SECONDS = 604800;

export async function refreshTokens(refreshToken) {
  const decoded = verifyRefreshToken(refreshToken);
  const user = await UserModel.findById(decoded.sub);

  if (!user) {
    return null;
  }

  return {
    accessToken: signAccessToken(user),
    refreshToken: signRefreshToken(user),
    expiresIn: ACCESS_EXPIRES_IN_SECONDS,
    refreshExpiresIn: REFRESH_EXPIRES_IN_SECONDS,
  };
}
