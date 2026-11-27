import { useSidebar } from "@/components/ui/sidebar";
import { PortalSwitcher } from "@/components/portals/portal-switcher";

/**
 * En-tête de la barre latérale : identité de l'espace courant.
 *
 * Affiche le logo GIGET (image, même ratio que « API GIGET » et « VIAE DOMO
 * GIGET »), le nom d'utilisateur, et le sélecteur d'espace — qui ne déploie son
 * tiroir que si l'utilisateur a accès à un autre espace.
 *
 * Barre latérale repliée : la largeur disponible (3 rem) ne permet pas le
 * wordmark complet ; le sélecteur y affiche l'emblème recadré.
 *
 * @param {object} props
 * @param {{name?: string, portalAccess?: object|null}} props.userData
 * @returns {JSX.Element}
 */
export function UserCard({ userData }) {
  const { state } = useSidebar();
  const isCollapsed = state === "collapsed";
  const portalAccess = userData?.portalAccess;

  return (
    <div
      className={`flex rounded-lg border bg-white shadow-sm transition-all duration-300 dark:bg-zinc-900 ${
        isCollapsed ? "flex-col items-center gap-1 p-1.5" : "flex-col p-3"
      }`}
    >
      <PortalSwitcher
        portalAccess={portalAccess}
        variant={isCollapsed ? "icon" : "header"}
        placement={isCollapsed ? "right-start" : "bottom-start"}
      />

      {!isCollapsed && (
        <span className="mt-2 truncate text-sm text-muted-foreground">{userData?.name}</span>
      )}
    </div>
  );
}
