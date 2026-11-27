import jwt from "jsonwebtoken";
import { config } from "#config/env/env.config";

export function signAccessToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      username: user.username,
      role: user.role,
      tokenType: "access",
    },
    config.auth.accessTokenSecret,
    { expiresIn: config.auth.accessTokenTtl },
  );
}

export function signRefreshToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      username: user.username,
      role: user.role,
      tokenType: "refresh",
    },
    config.auth.refreshTokenSecret,
    { expiresIn: config.auth.refreshTokenTtl },
  );
}

export function verifyRefreshToken(token) {
  const decoded = jwt.verify(token, config.auth.refreshTokenSecret);

  if (decoded?.tokenType !== "refresh") {
    throw new Error("Token de rafraîchissement invalide");
  }

  return decoded;
}

export function verifyAccessToken(token) {
  const decoded = jwt.verify(token, config.auth.accessTokenSecret);

  if (decoded?.tokenType !== "access") {
    throw new Error("Token d'accès invalide");
  }

  return decoded;
}
