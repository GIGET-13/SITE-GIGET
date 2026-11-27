import { Navigate } from "react-router-dom";
import useAuthUser from "react-auth-kit/hooks/useAuthUser";
import { resolveGigetHomeRoute } from "@/components/forms/auth/login/conf/handle-submit";
import { resolvePortalAccessForUser } from "@/config/portal-access";
import { CURRENT_PORTAL, PORTAL_ORDER, buildPortalSwitchUrl } from "@/config/portals";
import { PortalChoiceGrid } from "@/components/portals/portal-choice-grid";
import { resolveAuthUser } from "@/utils/auth-kit";
import { readActivePortal, readGigetLandingPath } from "@/utils/portal-session";
import { PortalsShell } from "./portals-shell";

/**
 * « Accéder à mon espace personnel ».
 *
 * Ramène l'utilisateur dans l'espace qu'il utilisait en dernier (et sur sa
 * dernière page), au lieu de le renvoyer systématiquement au back-office GIGET.
 * C'est ce qui corrige le retour intempestif sur la page de connexion après un
 * passage par VIAE DOMO ou API GIGET : la session du hub existe désormais, donc
 * la bascule est silencieuse.
 *
 * @returns {JSX.Element}
 */
export function PortalResumePage() {
  const authUser = resolveAuthUser(useAuthUser());

  if (!authUser) {
    return <Navigate to="/connexion" replace />;
  }

  const portalAccess = resolvePortalAccessForUser(authUser);
  const lastPortal = readActivePortal();

  // 1. Dernier espace choisi, s'il est toujours autorisé.
  if (lastPortal !== CURRENT_PORTAL && portalAccess?.[lastPortal]) {
    return <Navigate to={buildPortalSwitchUrl(lastPortal)} replace />;
  }

  // 2. Espace GIGET : dernière page visitée du back-office.
  if (portalAccess?.giget) {
    return (
      <Navigate
        to={readGigetLandingPath(authUser.username) || resolveGigetHomeRoute(authUser.role)}
        replace
      />
    );
  }

  const availablePortals = PORTAL_ORDER.filter((key) => portalAccess?.[key] === true);

  // 3. Un seul espace autorisé : on y va directement.
  if (availablePortals.length === 1) {
    return <Navigate to={buildPortalSwitchUrl(availablePortals[0])} replace />;
  }

  // 4. Aucun espace connu : choix explicite — même grille de logos que l'écran
  // de connexion, pour que le parcours soit identique d'un bout à l'autre.
  return (
    <PortalsShell title="Mes espaces">
      <PortalChoiceGrid
        permissions={portalAccess}
        onSelectPortal={(key) => window.location.assign(buildPortalSwitchUrl(key))}
      />
    </PortalsShell>
  );
}

export default PortalResumePage;
