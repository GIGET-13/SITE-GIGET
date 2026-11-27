import { useState } from "react";
import { Button } from "@/components/ui/button";
import { User } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  finalizeGigetLogin,
  handleSubmit,
  persistRememberMe,
  signInGigetSession,
} from "./conf/handle-submit";
import { PortalChoiceGrid } from "@/components/portals/portal-choice-grid";
import { getApiErrorMessage } from "@/utils/api-error";
import InputField from "@/components/forms/inputs/input-field";
import PasswordField from "@/components/forms/inputs/password-field";
import RememberMe from "@/components/forms/inputs/remember-me";
import useSignIn from "react-auth-kit/hooks/useSignIn";
import { toast } from "@/components/toast";
import { PORTAL_KEYS, PORTAL_ORDER, buildPortalSwitchUrl } from "@/config/portals";
import {
  beginPortalSwitch,
  endPortalSwitch,
  writeActivePortal,
} from "@/utils/portal-session";
import {
  requestApiGigetAccounts,
  requestApiGigetSelect,
  requestApiGigetSsoStart,
  requestViaedomoLaunchUrl,
} from "@/services/sso";

const VIAEDOMO_ONLY_ROLE = "VIAEDOMO_ONLY";

export default function LoginForm({
  formData,
  onChange,
  destinationChoice = null,
  setDestinationChoice = () => {},
}) {
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [apiGigetAccounts, setApiGigetAccounts] = useState(null);
  const [busyPortalKey, setBusyPortalKey] = useState(null);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const signIn = useSignIn();

  /** Espace explicitement demandé par l'URL (`/connexion?next=viaedomo`). */
  const requestedPortal = String(searchParams.get("next") || "").trim();

  /**
   * Ouvre la session du hub **puis** laisse l'onglet partir vers un autre espace.
   *
   * L'ordre est important : `beginPortalSwitch()` neutralise les gardes de route
   * avant que `signIn` ne les réveille, sinon elles redirigeraient vers le
   * back-office GIGET et l'écran de sélection serait détruit avant la bascule.
   *
   * @param {object} sessionPayload - Session GIGET normalisée.
   * @param {string} portalKey - Espace vers lequel l'utilisateur part.
   */
  const leaveToPortal = (sessionPayload, portalKey) => {
    beginPortalSwitch();
    writeActivePortal(portalKey);
    signInGigetSession(sessionPayload, signIn);
  };

  const openViaedomoPortal = async (sessionPayload) => {
    try {
      setLoading(true);
      const { launchUrl } = await requestViaedomoLaunchUrl(sessionPayload.auth.token);
      leaveToPortal(sessionPayload, PORTAL_KEYS.VIAEDOMO);
      window.location.href = launchUrl;
    } catch (error) {
      endPortalSwitch();
      const errorMessage =
        getApiErrorMessage(error) ||
        error?.message ||
        "Impossible d'ouvrir le portail VIAE DOMO pour le moment.";

      toast.error("Accès portail refusé", {
        description: errorMessage,
      });
    } finally {
      setLoading(false);
    }
  };

  /**
   * Sélectionne un compte API GIGET puis bascule.
   *
   * @param {string} accessToken - Token de la session GIGET.
   * @param {string} email - Compte API GIGET choisi.
   * @param {object} sessionPayload - Session GIGET normalisée.
   */
  const finalizeApiGiget = async (accessToken, email, sessionPayload) => {
    const { launchUrl } = await requestApiGigetSelect(accessToken, email);
    leaveToPortal(sessionPayload, PORTAL_KEYS.API_GIGET);
    window.location.href = launchUrl;
  };

  const openApiGigetPortal = async (sessionPayload) => {
    try {
      setLoading(true);
      const { ticket } = await requestApiGigetSsoStart(sessionPayload.auth.token);
      const accounts = await requestApiGigetAccounts(ticket);

      if (!accounts.length) {
        toast.error("Aucun compte", {
          description: "Aucun compte API GIGET trouvé pour cette organisation.",
        });
        return;
      }

      // Un seul compte : inutile de faire choisir, on bascule directement.
      if (accounts.length === 1) {
        await finalizeApiGiget(sessionPayload.auth.token, accounts[0].email, sessionPayload);
        return;
      }

      setApiGigetAccounts(accounts);
    } catch (error) {
      toast.error("Accès portail refusé", {
        description:
          getApiErrorMessage(error) ||
          error?.message ||
          "Impossible d'ouvrir le portail API GIGET.",
      });
    } finally {
      setLoading(false);
    }
  };

  const selectApiGigetAccount = async (email) => {
    try {
      setLoading(true);
      await finalizeApiGiget(
        destinationChoice.sessionPayload.auth.token,
        email,
        destinationChoice.sessionPayload,
      );
    } catch (error) {
      endPortalSwitch();
      toast.error("Erreur SSO", {
        description:
          getApiErrorMessage(error) ||
          error?.message ||
          "Impossible de finaliser la connexion.",
      });
    } finally {
      setLoading(false);
    }
  };

  /**
   * Bascule vers l'espace demandé par `?next=` : le hub signe le ticket et
   * renvoie l'utilisateur dans l'espace d'où il venait.
   *
   * @param {object} sessionPayload - Session GIGET normalisée.
   * @param {string} portalKey - Espace cible.
   */
  const goToRequestedPortal = (sessionPayload, portalKey) => {
    beginPortalSwitch();
    writeActivePortal(portalKey);
    signInGigetSession(sessionPayload, signIn);
    window.location.assign(buildPortalSwitchUrl(portalKey));
  };

  const onFormSubmit = async (e) => {
    const result = await handleSubmit(e, formData, setErrors, setLoading);
    if (!result?.success) return;

    persistRememberMe(formData, result.sessionPayload.userState.username);

    // ⚠️ `resolvePortalPermissions` renvoie un objet **indexé par clé d'espace**
    // ({ giget, viaedomo, apiGiget }). Les anciens noms `canAccess*` n'existent
    // plus : déstructurés par nom, ils valaient `undefined` pour tous les
    // comptes, d'où « Aucun portail autorisé pour ce compte ».
    const canAccessGiget = result.permissions?.[PORTAL_KEYS.GIGET] === true;
    const canAccessViaedomo = result.permissions?.[PORTAL_KEYS.VIAEDOMO] === true;
    const canAccessApiGiget = result.permissions?.[PORTAL_KEYS.API_GIGET] === true;
    const portalCount = [canAccessGiget, canAccessViaedomo, canAccessApiGiget].filter(Boolean)
      .length;
    const isViaedomoOnlyRole =
      result.sessionPayload?.userState?.role === VIAEDOMO_ONLY_ROLE;

    // Dossier « revenir dans mon espace » : la destination est déjà connue.
    if (
      PORTAL_ORDER.includes(requestedPortal) &&
      requestedPortal !== PORTAL_KEYS.GIGET &&
      result.permissions[requestedPortal]
    ) {
      toast.success("Connexion validée", {
        description: "Retour dans votre espace en cours...",
      });
      goToRequestedPortal(result.sessionPayload, requestedPortal);
      return;
    }

    if (isViaedomoOnlyRole) {
      toast.success("Connexion validée", {
        description: "Redirection vers VIAE DOMO en cours...",
      });
      await openViaedomoPortal(result.sessionPayload);
      return;
    }

    // Retour explicite au back-office du hub (`/connexion?next=giget`) : la
    // destination est déjà connue, inutile de reproposer le choix d'espace.
    if (requestedPortal === PORTAL_KEYS.GIGET && result.permissions[PORTAL_KEYS.GIGET]) {
      writeActivePortal(PORTAL_KEYS.GIGET);
      finalizeGigetLogin(result.sessionPayload, signIn, navigate);
      toast.success("Connexion validée", {
        description: "Retour dans votre espace en cours...",
      });
      return;
    }

    if (portalCount > 1) {
      setDestinationChoice(result);
      toast.success("Connexion validée", {
        description: "Choisissez maintenant le portail à ouvrir.",
      });
      return;
    }

    if (canAccessGiget) {
      // La session du hub est créée ici : c'est elle qui permet ensuite de
      // basculer vers les autres espaces sans ressaisir le mot de passe.
      finalizeGigetLogin(result.sessionPayload, signIn, navigate);
      toast.success("Connexion réussie !", {
        description: "Bienvenue sur le portail GIGET.",
      });
      return;
    }

    if (canAccessViaedomo) {
      toast.success("Connexion validée", {
        description: "Redirection vers VIAE DOMO en cours...",
      });
      await openViaedomoPortal(result.sessionPayload);
      return;
    }

    if (canAccessApiGiget) {
      await openApiGigetPortal(result.sessionPayload);
      return;
    }

    toast.error("Accès refusé", {
      description: "Aucun portail autorisé pour ce compte.",
    });
  };

  const goToGiget = () => {
    if (!destinationChoice?.sessionPayload) return;

    // Navigation **explicite** : la garde de `/connexion` ne peut pas assurer
    // cette redirection, elle s'efface dès qu'une bascule d'espace est marquée
    // (`isPortalSwitching()`). Un marquage resté actif après une bascule
    // avortée laissait l'utilisateur sur le formulaire — session pourtant bien
    // créée, seul un rechargement le faisait entrer.
    writeActivePortal(PORTAL_KEYS.GIGET);
    finalizeGigetLogin(destinationChoice.sessionPayload, signIn, navigate);
    toast.success("Connexion réussie !", {
      description: "Bienvenue sur le portail GIGET.",
    });
  };

  const goToViaedomo = async () => {
    if (!destinationChoice?.sessionPayload) return;
    await openViaedomoPortal(destinationChoice.sessionPayload);
  };

  if (destinationChoice?.sessionPayload && apiGigetAccounts) {
    return (
      <div className="space-y-4">
        <p className="text-sm font-semibold text-slate-700">Sélectionnez un compte API GIGET :</p>
        <div className="max-h-48 space-y-2 overflow-y-auto">
          {apiGigetAccounts.map((account) => (
            <button
              key={account.email}
              type="button"
              onClick={() => selectApiGigetAccount(account.email)}
              disabled={loading}
              className="w-full rounded-lg border border-slate-200 px-4 py-3 text-left transition-colors hover:border-[#800020] hover:bg-[#800020]/5"
            >
              <span className="text-sm font-medium text-slate-900">{account.email}</span>
              <span className="ml-2 text-xs text-slate-500">{account.role}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setApiGigetAccounts(null)}
          className="w-full text-sm text-slate-600 underline underline-offset-2 hover:text-slate-900"
        >
          Retour au choix du portail
        </button>
      </div>
    );
  }

  if (destinationChoice?.sessionPayload) {
    const permissions = destinationChoice.permissions || {};
    const isViaedomoOnlyRole =
      destinationChoice.sessionPayload?.userState?.role === VIAEDOMO_ONLY_ROLE;

    /**
     * Ouvre l'espace choisi dans la grille.
     *
     * @param {string} portalKey - Espace sélectionné (PORTAL_KEYS.*).
     */
    const selectPortal = (portalKey) => {
      setBusyPortalKey(portalKey);

      if (portalKey === PORTAL_KEYS.GIGET) {
        goToGiget();
        return;
      }

      // L'échec est déjà remonté par un toast dans le handler : on se contente
      // de relâcher la case occupée.
      const opening =
        portalKey === PORTAL_KEYS.VIAEDOMO
          ? goToViaedomo()
          : openApiGigetPortal(destinationChoice.sessionPayload);

      Promise.resolve(opening)
        .catch(() => {})
        .finally(() => setBusyPortalKey(null));
    };

    return (
      <div className="space-y-5">
        <p className="text-center text-sm font-semibold text-slate-700">
          Choisissez l'espace à ouvrir
        </p>

        <PortalChoiceGrid
          permissions={permissions}
          disabledKeys={isViaedomoOnlyRole ? [PORTAL_KEYS.API_GIGET] : []}
          busyKey={busyPortalKey}
          onSelectPortal={selectPortal}
        />

        <button
          type="button"
          onClick={() => {
            setBusyPortalKey(null);
            setDestinationChoice(null);
            setApiGigetAccounts(null);
          }}
          className="w-full text-sm text-slate-600 underline underline-offset-2 hover:text-slate-900"
        >
          Se connecter avec un autre compte
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onFormSubmit} className="space-y-5">
      <InputField
        id="username"
        label="Nom d'utilisateur"
        icon={User}
        value={formData.username}
        onChange={(e) => onChange("username", e.target.value)}
        placeholder="Nom d'utilisateur"
        error={errors.username}
        required
      />

      <PasswordField
        id="password"
        label="Mot de passe"
        value={formData.password}
        onChange={(e) => onChange("password", e.target.value)}
        error={errors.password}
        required
      />

      <RememberMe
        checked={formData.rememberMe}
        onChange={(val) => onChange("rememberMe", val)}
      />

      <div className="-mt-5 text-end">
        <a href="#" className="text-sm text-blue-800 hover:underline">
          Conditions d'utilisation
        </a>
      </div>

      <Button
        type="submit"
        className="w-full cursor-pointer bg-[#f50a0a] text-white transition-colors duration-300 hover:bg-[#D04444]"
      >
        {loading ? "Connexion..." : "Se connecter"}
      </Button>
    </form>
  );
}
