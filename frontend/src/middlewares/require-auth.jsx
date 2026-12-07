import { resolvePortalAccessForUser } from "@/config/portal-access";
import { resolveAuthUser, resolveIsAuthenticated } from "@/utils/auth-kit";
import useAuthUser from "react-auth-kit/hooks/useAuthUser";
import useIsAuthenticated from "react-auth-kit/hooks/useIsAuthenticated";
import { Navigate, useLocation } from "react-router-dom";

/**
 * Garde d'accès au back-office GIGET.
 *
 * Deux conditions : une session hub valide **et** un rôle réellement autorisé
 * sur l'espace GIGET. Depuis que la session du hub est créée pour tous les
 * portails (y compris les comptes VIAE DOMO uniquement), l'authentification
 * seule ne suffit plus à ouvrir `/admin/*` : sans ce second test, un compte
 * TEMP-… pourrait atteindre le back-office par saisie directe d'URL.
 *
 * @param {{children: React.ReactNode}} props
 * @returns {JSX.Element}
 */
export default function RequireAuth({ children }) {
  const authState = useIsAuthenticated();
  const authUser = useAuthUser();
  const location = useLocation();
  const isAuthenticated = resolveIsAuthenticated(authState);
  const user = resolveAuthUser(authUser);

  if (!isAuthenticated || !user) {
    return <Navigate to="/connexion" replace state={{ from: location }} />;
  }

  const portalAccess = resolvePortalAccessForUser(user);

  if (!portalAccess?.giget) {
    // Compte authentifié mais sans droit sur GIGET : on l'oriente vers ses
    // espaces autorisés au lieu de le laisser sur une page interdite.
    return <Navigate to="/portail" replace />;
  }

  return children;
}
