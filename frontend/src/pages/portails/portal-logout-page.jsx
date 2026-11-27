import { useEffect, useRef } from "react";
import useSignOut from "react-auth-kit/hooks/useSignOut";
import { PORTAL_LOGIN_PATH } from "@/config/portals";
import { clearPortalSession } from "@/utils/portal-session";

/**
 * Déconnexion du hub GIGET.
 *
 * Depuis que la session du hub est créée pour **tous** les espaces, quitter
 * VIAE DOMO ou API GIGET ne suffit plus à se déconnecter : giget.fr conserverait
 * la session et reconnecterait l'utilisateur automatiquement. Cette route purge
 * donc explicitement la session du hub (et la mémoire d'espace), puis renvoie
 * sur la page de connexion du hub (`/connexion`) — destination commune aux
 * déconnexions des trois espaces — au lieu de la vitrine publique.
 *
 * @returns {null}
 */
export function PortalLogoutPage() {
  const signOut = useSignOut();
  const doneRef = useRef(false);

  useEffect(() => {
    if (doneRef.current) return;
    doneRef.current = true;

    signOut();
    clearPortalSession();

    // Rechargement complet (et non `navigate`) : `/connexion` est gardée par
    // `PublicOnlyRoute`, qui renverrait vers le back-office si elle lisait un
    // état d'authentification pas encore purgé.
    window.location.replace(PORTAL_LOGIN_PATH);
  }, [signOut]);

  return null;
}

export default PortalLogoutPage;
