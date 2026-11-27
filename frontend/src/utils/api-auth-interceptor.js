/**
 * Intercepteur global axios — attache la clé de session (Bearer token) à
 * tous les appels `/api/*` du frontend.
 *
 * Le token d'accès est lu dynamiquement depuis le localStorage (`_auth`, nom
 * du store react-auth-kit) à chaque requête, ce qui fonctionne aussi bien
 * pour les appels déclenchés hors d'un composant React (services, hooks) que
 * dans la boucle de vie de l'application. Les appels déjà munis d'un en-tête
 * `Authorization` (ex. SSO) sont laissés intacts.
 *
 * @module utils/api-auth-interceptor
 */

import axios from "axios";

const TOKEN_STORAGE_KEY = "_auth";
const API_PATH_PATTERN = /\/api(?:\/|\?|$)/;

function readAccessToken() {
  try {
    return String(localStorage.getItem(TOKEN_STORAGE_KEY) || "").trim();
  } catch {
    return "";
  }
}

function targetsApi(config) {
  const url = String(config?.url || "");
  const baseUrl = String(config?.baseURL || "");

  return API_PATH_PATTERN.test(url) || API_PATH_PATTERN.test(baseUrl);
}

function getHeader(headers, name) {
  if (!headers) return undefined;

  if (typeof headers.get === "function") {
    return headers.get(name) ?? headers.get(name.toLowerCase());
  }

  return headers[name] ?? headers[name.toLowerCase()];
}

function setHeader(headers, name, value) {
  if (!headers) return { [name]: value };

  if (typeof headers.set === "function") {
    headers.set(name, value);
    return headers;
  }

  headers[name] = value;
  return headers;
}

axios.interceptors.request.use((config) => {
  if (!config || !targetsApi(config)) {
    return config;
  }

  const existingAuthorization = getHeader(config.headers, "Authorization");
  if (existingAuthorization) {
    return config;
  }

  const token = readAccessToken();
  if (!token) {
    return config;
  }

  config.headers = setHeader(config.headers, "Authorization", `Bearer ${token}`);
  return config;
});

export function getApiAccessToken() {
  return readAccessToken();
}

export default axios;
