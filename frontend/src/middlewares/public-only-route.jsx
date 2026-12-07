import { resolveGigetHomeRoute } from "@/components/forms/auth/login/conf/handle-submit";
import { resolvePortalAccessForUser } from "@/config/portal-access";
import { PORTAL_KEYS, PORTAL_ORDER, buildPortalSwitchUrl } from "@/config/portals";
import { resolveAuthUser, resolveIsAuthenticated } from "@/utils/auth-kit";
import { isPortalSwitching, readGigetLandingPath } from "@/utils/portal-session";
import useAuthUser from "react-auth-kit/hooks/useAuthUser";
import useIsAuthenticated from "react-auth-kit/hooks/useIsAuthenticated";
import { Navigate, useSearchParams } from "react-router-dom";

/**
 * Garde de la page de connexion.
 *
 * Comportement une fois authentifié :
 * - `?next=<espace>` autorisé et différent de GIGET → bascule immédiate vers cet
 *   espace (c'est le chemin emprunté par « Accéder à mon espace personnel »
 *   pour ramener l'utilisateur là où il était) ;
 * - sinon accès GIGET → dernière page visitée du back-office, à défaut son
 *   accueil par rôle ;
 * - sinon → `/portail`, qui propose les espaces réellement autorisés.
 *
 * @param {{children: React.ReactNode}} props
 * @returns {JSX.Element}
 */
export default function PublicOnlyRoute({ children }) {
  const authState = useIsAuthenticated();
  const authUser = useAuthUser();
  const [searchParams] = useSearchParams();
  const isAuthenticated = resolveIsAuthenticated(authState);
  const user = resolveAuthUser(authUser);

  // Une bascule est en cours : la page doit rester affichée jusqu'à la
  // redirection effective (sinon la garde détruirait l'écran de sélection).
  if (isPortalSwitching()) {
    return children;
  }

  if (!isAuthenticated || !user) {
    return children;
  }

  const portalAccess = resolvePortalAccessForUser(user);
  const requestedPortal = String(searchParams.get("next") || "").trim();

  if (
    PORTAL_ORDER.includes(requestedPortal) &&
    requestedPortal !== PORTAL_KEYS.GIGET &&
    portalAccess?.[requestedPortal]
  ) {
    return <Navigate to={buildPortalSwitchUrl(requestedPortal)} replace />;
  }

  if (portalAccess?.giget) {
    return (
      <Navigate
        to={readGigetLandingPath(user.username) || resolveGigetHomeRoute(user.role)}
        replace
      />
    );
  }

  return <Navigate to="/portail" replace />;
}
