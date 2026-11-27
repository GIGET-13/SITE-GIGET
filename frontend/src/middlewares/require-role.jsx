import { Navigate, useLocation } from "react-router-dom";
import useAuthUser from "react-auth-kit/hooks/useAuthUser";
import { resolveAuthUser } from "@/utils/auth-kit";
import { resolveGigetHomeRoute } from "@/components/forms/auth/login/conf/handle-submit";

/**
 * Garde de rôle au niveau des routes `/admin/*`.
 *
 * Le menu latéral filtre déjà les entrées par rôle, mais une simple saisie
 * d'URL contournait cette barrière : cette garde ferme l'accès à l'ouverture,
 * en réutilisant exactement les mêmes listes `allowedRoles` que le menu.
 *
 * @param {{allowedRoles: string[], children: React.ReactNode}} props
 * @returns {JSX.Element}
 */
export default function RequireRole({ allowedRoles = [], children }) {
  const authUser = useAuthUser();
  const user = resolveAuthUser(authUser);
  const location = useLocation();

  if (!user) {
    return <Navigate to="/connexion" replace state={{ from: location }} />;
  }

  const role = user.role;
  const isAllowed =
    Array.isArray(allowedRoles) &&
    allowedRoles.length > 0 &&
    allowedRoles.includes(role);

  if (isAllowed) {
    return children;
  }

  // Renvoi vers la page d'accueil du rôle, en évitant une boucle si cette
  // page est elle-même interdite.
  const home = resolveGigetHomeRoute(role);
  const target =
    home && home !== location.pathname ? home : "/portail";

  return <Navigate to={target} replace state={{ from: location }} />;
}