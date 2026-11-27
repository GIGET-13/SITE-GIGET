import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import useAuthUser from "react-auth-kit/hooks/useAuthUser";
import { resolveGigetHomeRoute } from "@/components/forms/auth/login/conf/handle-submit";
import { resolvePortalAccessForUser } from "@/config/portal-access";
import { PORTAL_KEYS, PORTAL_ORDER, PORTAL_RESUME_PATH, PORTALS } from "@/config/portals";
import { resolveAuthUser } from "@/utils/auth-kit";
import { getApiErrorMessage } from "@/utils/api-error";
import {
  beginPortalSwitch,
  endPortalSwitch,
  readGigetLandingPath,
  writeActivePortal,
} from "@/utils/portal-session";
import { GIGET_BORDEAUX, PortalsShell } from "./portals-shell";
import {
  requestApiGigetAccounts,
  requestApiGigetSelect,
  requestApiGigetSsoStart,
  requestViaedomoLaunchUrl,
} from "@/services/sso";

/**
 * Lit l'access token de la session hub (react-auth-kit, `authName: "_auth"`).
 * Même accès direct que `TokenRefreshMonitor` dans `main.jsx`.
 *
 * @returns {string} Token, ou chaîne vide.
 */
function readGigetAccessToken() {
  try {
    return String(localStorage.getItem("_auth") || "").trim();
  } catch {
    return "";
  }
}

/**
 * Extrait un message lisible d'une erreur axios.
 *
 * @param {unknown} error
 * @param {string} fallback
 * @returns {string}
 */
function readErrorMessage(error, fallback) {
  return getApiErrorMessage(error) || error?.message || fallback;
}

/**
 * Relais SSO du hub.
 *
 * Point de passage **unique** de toutes les bascules d'espace : giget.fr est la
 * seule application qui détient le secret partagé, donc la seule capable de
 * signer un ticket SSO. Les autres espaces y renvoient l'utilisateur
 * (`/sso/relay?to=…`) au lieu de tenter une bascule directe, impossible à
 * sécuriser entre sous-domaines.
 *
 * Il accepte aussi `?to=giget` : le retour au back-office du hub, qui ne nécessite
 * aucun ticket (la session du hub est déjà ouverte) mais qui doit passer par ici —
 * sans cela l'utilisateur atterrit sur la vitrine publique, et « Accéder à mon
 * espace personnel » le renvoie vers l'espace qu'il venait de quitter.
 *
 * @returns {JSX.Element}
 */
export function SsoRelayPage() {
  const [searchParams] = useSearchParams();
  const target = String(searchParams.get("to") || "").trim();
  const [state, setState] = useState({
    status: "loading",
    message: "Préparation de votre espace…",
    accounts: null,
  });
  const startedRef = useRef(false);
  const tokenRef = useRef("");
  const authUser = resolveAuthUser(useAuthUser());
  const authUserRef = useRef(authUser);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    const token = readGigetAccessToken();
    tokenRef.current = token;

    if (!target || !PORTAL_ORDER.includes(target)) {
      setState({
        status: "error",
        message: "Espace inconnu ou non pris en charge par le relais.",
        accounts: null,
      });
      return;
    }

    // Pas de session hub : on renvoie vers la connexion en mémorisant la
    // destination, pour y arriver directement après identification.
    if (!token) {
      window.location.replace(`/connexion?next=${encodeURIComponent(target)}`);
      return;
    }

    beginPortalSwitch();
    writeActivePortal(target);

    /**
     * Espace GIGET : la session du hub est déjà ouverte, aucun ticket n'est
     * requis. On rejoint directement le back-office (dernière page visitée,
     * sinon l'accueil du rôle) — c'est ce qui évite l'aller-retour par la
     * vitrine publique, puis la reprise du dernier espace (VIAE DOMO) qui
     * renvoyait l'utilisateur d'où il venait.
     */
    const openGigetHome = () => {
      const user = authUserRef.current;
      const portalAccess = resolvePortalAccessForUser(user);

      // Compte authentifié mais sans droit GIGET (ex. rôle VIAEDOMO_ONLY) :
      // on l'oriente vers ses espaces autorisés.
      if (!user || !portalAccess?.[PORTAL_KEYS.GIGET]) {
        window.location.replace(PORTAL_RESUME_PATH);
        return;
      }

      window.location.replace(
        readGigetLandingPath(user.username) || resolveGigetHomeRoute(user.role),
      );
    };

    const openViaedomo = async () => {
      const { launchUrl } = await requestViaedomoLaunchUrl(token);
      window.location.replace(launchUrl);
    };

    const openApiGigetAccount = async (email) => {
      const { launchUrl } = await requestApiGigetSelect(token, email);
      window.location.replace(launchUrl);
    };

    const openApiGiget = async () => {
      const { ticket } = await requestApiGigetSsoStart(token);
      const accounts = await requestApiGigetAccounts(ticket);

      if (!accounts.length) {
        throw new Error("Aucun compte API GIGET n'est associé à votre organisation.");
      }

      if (accounts.length === 1) {
        await openApiGigetAccount(accounts[0].email);
        return;
      }

      setState({
        status: "choosing",
        message: "Plusieurs comptes API GIGET sont associés à votre organisation.",
        accounts,
      });
    };

    const run = async () => {
      try {
        if (target === PORTAL_KEYS.GIGET) {
          openGigetHome();
          return;
        }

        if (target === PORTAL_KEYS.VIAEDOMO) {
          await openViaedomo();
          return;
        }

        if (target === PORTAL_KEYS.API_GIGET) {
          await openApiGiget();
        }
      } catch (error) {
        endPortalSwitch();

        if (error?.response?.status === 401) {
          window.location.replace(`/connexion?next=${encodeURIComponent(target)}`);
          return;
        }

        setState({
          status: "error",
          message: readErrorMessage(error, "Impossible d'ouvrir cet espace pour le moment."),
          accounts: null,
        });
      }
    };

    run();
  }, [target]);

  /**
   * Sélectionne un compte API GIGET puis redirige.
   *
   * @param {string} email - Compte choisi.
   */
  const selectAccount = async (email) => {
    setState({ status: "loading", message: "Ouverture de votre espace…", accounts: null });

    try {
      const { launchUrl } = await requestApiGigetSelect(tokenRef.current, email);
      window.location.replace(launchUrl);
    } catch (error) {
      endPortalSwitch();
      setState({
        status: "error",
        message: readErrorMessage(error, "Impossible de finaliser la connexion."),
        accounts: null,
      });
    }
  };

  const targetLabel = PORTALS[target]?.label || "votre espace";

  return (
    <PortalsShell title={`Ouverture de ${targetLabel}`}>
      {state.status === "choosing" ? (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">{state.message}</p>
          <div className="max-h-72 space-y-2 overflow-y-auto">
            {state.accounts.map((account) => (
              <button
                key={account.email}
                type="button"
                onClick={() => selectAccount(account.email)}
                className="w-full rounded-lg border border-slate-200 px-4 py-3 text-left transition-colors hover:border-[#800020] hover:bg-[#800020]/5"
              >
                <span className="text-sm font-medium text-slate-900">{account.email}</span>
                <span className="ml-2 text-xs text-slate-500">{account.role}</span>
              </button>
            ))}
          </div>
        </div>
      ) : state.status === "loading" ? (
        <div className="flex items-center gap-3 text-slate-500">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-slate-600" />
          <span>{state.message}</span>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="font-semibold text-red-600">{state.message}</p>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-lg px-4 py-2 font-semibold text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: GIGET_BORDEAUX }}
          >
            Retour à l'accueil
          </a>
        </div>
      )}
    </PortalsShell>
  );
}

export default SsoRelayPage;
