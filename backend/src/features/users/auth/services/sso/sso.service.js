import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import { config } from "#config/env/env.config";
import {
  VIAEDOMO_ONLY_ROLE,
  VIAEDOMO_ONLY_USERNAME_PREFIX,
  canAccessApiGigetPortal,
  resolvePortalAccess,
} from "#features/users/config/portal-access.config";
import {
  isRoleAllowedForSso,
  mapLegacyRoleToViaedomoRole,
  resolveViaedomoSurnameFromGigetUsername,
} from "#features/users/config/usernameMapping.config";
import { UserModel } from "#features/users/models/user.model";
import { verifyAccessToken } from "../tokens/jwt.service.js";

function createError(status, message) {
  return {
    error: {
      status,
      body: {
        success: false,
        message,
      },
    },
  };
}

function readBearerToken(headers) {
  const authHeader = String(headers?.authorization || "");

  if (!authHeader.startsWith("Bearer ")) {
    return null;
  }

  const token = authHeader.slice("Bearer ".length).trim();
  return token || null;
}

function isViaedomoOnlyAccount(user) {
  const role = String(user?.role || "")
    .trim()
    .toUpperCase();
  const username = String(user?.username || "")
    .trim()
    .toUpperCase();

  return role === VIAEDOMO_ONLY_ROLE || username.startsWith(VIAEDOMO_ONLY_USERNAME_PREFIX);
}

async function resolveAuthenticatedUser(headers) {
  const accessToken = readBearerToken(headers);

  if (!accessToken) {
    return createError(401, "Token d'authentification requis");
  }

  let decoded;

  try {
    decoded = verifyAccessToken(accessToken);
  } catch {
    return createError(401, "Token d'authentification invalide");
  }

  const userId = decoded?.sub;
  const user = userId ? await UserModel.findById(userId) : null;

  if (!user) {
    return createError(401, "Session introuvable");
  }

  return { user };
}

function createSignedTicket(payload, audience) {
  if (!config.sso.sharedSecret) {
    return createError(500, "Configuration SSO incomplète côté portail.");
  }

  const ticket = jwt.sign(
    {
      jti: randomUUID(),
      ...payload,
    },
    config.sso.sharedSecret,
    {
      expiresIn: config.sso.ticketExpiresIn,
      issuer: config.sso.ticketIssuer,
      audience,
    },
  );

  return { ticket };
}

export async function startViaedomoSso(headers) {
  const authResult = await resolveAuthenticatedUser(headers);

  if (authResult.error) {
    return authResult;
  }

  const { user } = authResult;

  if (!isRoleAllowedForSso(user.role) && !isViaedomoOnlyAccount(user)) {
    return createError(
      403,
      "Votre rôle n'est pas autorisé à ouvrir le portail VIAE DOMO depuis GIGET.",
    );
  }

  const viaeSurname = resolveViaedomoSurnameFromGigetUsername(user.username);
  const viaeExpectedRole =
    mapLegacyRoleToViaedomoRole(user.role) ||
    (isViaedomoOnlyAccount(user) ? VIAEDOMO_ONLY_ROLE : null);

  if (!viaeSurname || !viaeExpectedRole) {
    return createError(403, "Mapping SSO incomplet pour cet utilisateur.");
  }

  const ticketResult = createSignedTicket(
    {
      gigetUserId: String(user._id),
      gigetUsername: user.username,
      gigetRole: user.role,
      viaeSurname,
      viaeExpectedRole,
      portalAccess: resolvePortalAccess(user),
    },
    config.sso.viaedomoAudience,
  );

  if (ticketResult.error) {
    return ticketResult;
  }

  return {
    success: true,
    data: {
      ticket: ticketResult.ticket,
      launchUrl: `${config.sso.viaedomoPortalUrl}/#/sso/callback?ticket=${encodeURIComponent(ticketResult.ticket)}`,
      viaeSurname,
      viaeExpectedRole,
      portalAccess: resolvePortalAccess(user),
    },
  };
}

export async function startApiGigetSso(headers) {
  const authResult = await resolveAuthenticatedUser(headers);

  if (authResult.error) {
    return authResult;
  }

  const { user } = authResult;

  if (!canAccessApiGigetPortal(user)) {
    return createError(403, "Ce compte n'est pas autorisé à accéder à l'API GIGET.");
  }

  const ticketResult = createSignedTicket(
    {
      gigetUserId: String(user._id),
      gigetUsername: user.username,
      gigetRole: user.role,
      portalAccess: resolvePortalAccess(user),
    },
    config.sso.apiGigetAudience,
  );

  if (ticketResult.error) {
    return ticketResult;
  }

  return {
    success: true,
    data: {
      ticket: ticketResult.ticket,
      portalAccess: resolvePortalAccess(user),
    },
  };
}

export async function selectApiGigetSso(headers, payload) {
  const authResult = await resolveAuthenticatedUser(headers);

  if (authResult.error) {
    return authResult;
  }

  const { user } = authResult;

  if (!canAccessApiGigetPortal(user)) {
    return createError(403, "Ce compte n'est pas autorisé à accéder à l'API GIGET.");
  }

  const email = String(payload?.email || "")
    .trim()
    .toLowerCase();

  if (!email) {
    return createError(400, "Email requis.");
  }

  const ticketResult = createSignedTicket(
    {
      gigetUserId: String(user._id),
      gigetUsername: user.username,
      gigetRole: user.role,
      selectedEmail: email,
      portalAccess: resolvePortalAccess(user),
    },
    config.sso.apiGigetAudience,
  );

  if (ticketResult.error) {
    return ticketResult;
  }

  return {
    success: true,
    data: {
      ticket: ticketResult.ticket,
      launchUrl: `${config.sso.apiGigetPortalUrl}/#/sso/callback?ticket=${encodeURIComponent(ticketResult.ticket)}`,
      portalAccess: resolvePortalAccess(user),
    },
  };
}
