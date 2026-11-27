/**
 * Appels HTTP du protocole SSO GIGET (émission de tickets).
 *
 * Toutes ces routes vivent sur le hub giget.fr (`/api/auth/sso/*`) — c'est la
 * seule application qui détient `SSO_SHARED_SECRET` et peut donc signer un
 * ticket. Les autres espaces passent par la page relais du hub.
 *
 * @module services/sso
 */

import axios from "axios";
import { GIGET_HUB_URL } from "@/config/portals";

/** Base des routes SSO du hub. En dev, `window.location.origin` passe par le proxy Vite. */
function ssoBaseUrl() {
  const origin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : GIGET_HUB_URL;

  return `${origin}/api/auth/sso`;
}

function bearerHeaders(accessToken) {
  return { headers: { Authorization: `Bearer ${accessToken}` } };
}

/**
 * Demande au hub un ticket SSO VIAE DOMO.
 *
 * @param {string} accessToken - Access token de la session giget.fr.
 * @returns {Promise<{launchUrl: string, ticket: string, portalAccess: object|null}>}
 */
export async function requestViaedomoLaunchUrl(accessToken) {
  const response = await axios.post(`${ssoBaseUrl()}/start`, {}, bearerHeaders(accessToken));
  const data = response.data?.data;
  const launchUrl = data?.launchUrl;

  if (!launchUrl) {
    throw new Error("URL portail VIAE DOMO introuvable");
  }

  return { launchUrl, ticket: data?.ticket || "", portalAccess: data?.portalAccess || null };
}

/**
 * Demande au hub un ticket SSO API GIGET (étape 1 : découverte des comptes).
 *
 * @param {string} accessToken - Access token de la session giget.fr.
 * @returns {Promise<{ticket: string, portalAccess: object|null}>}
 */
export async function requestApiGigetSsoStart(accessToken) {
  const res = await axios.post(
    `${ssoBaseUrl()}/api-giget/start`,
    {},
    bearerHeaders(accessToken),
  );
  const ticket = res.data?.data?.ticket;

  if (!ticket) throw new Error("Ticket SSO API GIGET introuvable");

  return { ticket, portalAccess: res.data?.data?.portalAccess || null };
}

/**
 * Liste les comptes API GIGET disponibles pour l'organisation du ticket.
 *
 * @param {string} ticket - Ticket SSO API GIGET (étape 1).
 * @returns {Promise<Array<{email: string, role: string}>>}
 */
export async function requestApiGigetAccounts(ticket) {
  const res = await axios.post("https://api.giget.fr/api/auth/sso/accounts", { ticket });
  return res.data?.data?.accounts || [];
}

/**
 * Finalise le SSO API GIGET sur un compte choisi (étape 2).
 *
 * @param {string} accessToken - Access token de la session giget.fr.
 * @param {string} email - Email du compte API GIGET sélectionné.
 * @returns {Promise<{launchUrl: string, portalAccess: object|null}>}
 */
export async function requestApiGigetSelect(accessToken, email) {
  const res = await axios.post(
    `${ssoBaseUrl()}/api-giget/select`,
    { email },
    bearerHeaders(accessToken),
  );
  const launchUrl = res.data?.data?.launchUrl;

  if (!launchUrl) throw new Error("URL portail API GIGET introuvable");

  return { launchUrl, portalAccess: res.data?.data?.portalAccess || null };
}
