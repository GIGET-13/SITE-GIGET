import axios from "axios";
import { toast } from "@/components/toast";
import { resolvePortalPermissions } from "@/config/portal-access";
import { readGigetLandingPath } from "@/utils/portal-session";
import { validateForm } from "./validation";
import { encrypt } from "@/utils/crypto";
import { getApiErrorMessage } from "@/utils/api-error";

// Les appels SSO vivent dans `@/services/sso` : ils sont partagés avec la page
// relais `/sso/relay`. Ré-exportés ici pour ne pas casser les imports existants.
export {
  requestApiGigetAccounts,
  requestApiGigetSelect,
  requestApiGigetSsoStart,
  requestViaedomoLaunchUrl,
} from "@/services/sso";

export { resolvePortalPermissions };

export function resolveGigetHomeRoute(role) {
  switch (role) {
    case "Plomberie":
    case "Plomberie-Magasinier":
    case "Plomberie-Invité":
      return "/admin/rapports/valides";
    case "Prestataire":
    case "Sous-Prestataire":
      return "/admin/reserves";
    case "Administrateur":
    case "Consultant":
    case "Adhérent":
      return "/admin/rapports/valides";
    default:
      return "/connexion";
  }
}

function normalizeSessionPayload(data) {
  const {
    accessToken,
    refreshToken,
    refreshExpiresIn,
    expiresIn,
    _id,
    username,
    emails,
    role,
    termsAccepted,
  } = data;

  return {
    auth: {
      token: accessToken,
      type: "Bearer",
      expiresIn,
    },
    refreshToken,
    refreshTokenExpireIn: refreshExpiresIn,
    userState: {
      _id: typeof _id === "string" ? _id : _id.toString(),
      username,
      emails,
      role,
      termsAccepted,
    },
  };
}

export function persistRememberMe(formData, username) {
  if (formData.rememberMe) {
    localStorage.setItem("rememberedUsername", username);
    localStorage.setItem("rememberMe", "true");
    if (formData.password) {
      localStorage.setItem("rememberedPassword", encrypt(formData.password));
    }
    return;
  }

  localStorage.removeItem("rememberedUsername");
  localStorage.removeItem("rememberedPassword");
  localStorage.removeItem("rememberMe");
}

/**
 * Ouvre la session du hub giget.fr (react-auth-kit), sans naviguer.
 *
 * ⚠️ Appelée **systématiquement** après une connexion réussie, y compris quand
 * la destination choisie est VIAE DOMO ou API GIGET : c'est la condition pour
 * que le hub puisse re-signer un ticket plus tard (bascule d'espace, reprise
 * du dernier espace depuis « Accéder à mon espace personnel »).
 *
 * @param {object} sessionPayload - Payload normalisé de `normalizeSessionPayload`.
 * @param {Function} signIn - `useSignIn()` de react-auth-kit.
 * @returns {void}
 */
export function signInGigetSession(sessionPayload, signIn) {
  signIn({
    auth: sessionPayload.auth,
    refresh: sessionPayload.refreshToken,
    refreshTokenExpireIn: sessionPayload.refreshTokenExpireIn,
    userState: sessionPayload.userState,
  });
}

/**
 * Ouvre la session du hub puis rejoint l'espace GIGET.
 *
 * La destination reprend exactement celle des gardes de route (dernière page
 * visitée de l'utilisateur, sinon l'accueil de son rôle) : sans cette
 * concordance, l'utilisateur verrait un aller-retour visible entre deux pages.
 *
 * @param {object} sessionPayload - Payload normalisé.
 * @param {Function} signIn - `useSignIn()` de react-auth-kit.
 * @param {Function} navigate - `useNavigate()` du routeur.
 * @param {string} [targetRoute] - Destination explicite (facultative).
 * @returns {void}
 */
export function finalizeGigetLogin(sessionPayload, signIn, navigate, targetRoute) {
  signInGigetSession(sessionPayload, signIn);

  const { role, username } = sessionPayload.userState;

  navigate(targetRoute || readGigetLandingPath(username) || resolveGigetHomeRoute(role));
}

export const handleSubmit = async (
  e,
  formData,
  setErrors,
  setLoading,
) => {
  e.preventDefault();

  const validationErrors = await validateForm(formData);
  if (Object.keys(validationErrors).length > 0) {
    setErrors(validationErrors);
    return;
  }

  setLoading(true);
  try {
    const res = await axios.post("https://giget.fr/api/auth/login", {
      username: formData.username,
      password: formData.password,
    });

    const sessionPayload = normalizeSessionPayload(res.data);
    const permissions = resolvePortalPermissions(
      sessionPayload.userState.role,
      sessionPayload.userState.username,
    );

    return {
      success: true,
      sessionPayload,
      permissions,
    };
  } catch (err) {
    toast.error("Erreur de connexion", {
      description:
        getApiErrorMessage(err) || "Veuillez réessayer plus tard.",
    });
    return {
      success: false,
      error: err,
    };
  } finally {
    setLoading(false);
  }
};
