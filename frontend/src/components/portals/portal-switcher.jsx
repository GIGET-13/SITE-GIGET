import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Link } from "react-router-dom";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { CURRENT_PORTAL, PORTALS, resolveSwitchablePortals } from "@/config/portals";
import { writeActivePortal } from "@/utils/portal-session";

/** Bordeaux GIGET — couleur de marque commune aux trois espaces. */
const GIGET_BORDEAUX = "#800020";

/**
 * Boîtes d'affichage du logo — identiques dans les trois applications, toutes au
 * ratio 3:1 des visuels fournis (1024×341). L'emblème occupe la même hauteur
 * dans les trois fichiers : à boîte égale, les trois cartes sont superposables.
 *
 * `icon` est l'exception : la barre latérale repliée (3 rem) ne permet pas le
 * wordmark complet ; on y recadre l'emblème (carré de gauche) via `object-cover`.
 */
const LOGO_BOX = Object.freeze({
  header: "h-12 w-[144px]",
  icon: "h-9 w-9",
});

/**
 * Largeur du tiroir : la boîte logo **plus sa gouttière**, pour que les logos
 * du tiroir s'affichent à la même largeur que celui de la nav.
 */
const DRAWER_WIDTH = "w-[160px]";

/**
 * Clé de gabarit effective du logo.
 *
 * @param {"header"|"icon"} variant
 * @returns {keyof typeof LOGO_BOX}
 */
function resolveLogoBox(variant) {
  return variant === "icon" ? "icon" : "header";
}

/**
 * Sélecteur d'espace GIGET.
 *
 * Affiche **toujours** le logo de l'espace courant ; le chevron et le tiroir
 * n'apparaissent que si l'utilisateur a accès à au moins un autre espace que
 * celui qu'il consulte (une seule autorisation ⇒ rien à basculer). Le tiroir se
 * déploie sous le logo — encadré, chaque espace dans une carte bordée — et les
 * logos qu'il contient ont la même dimension que celui de la nav (VIAE DOMO est
 * toujours proposé en dernier).
 *
 * Chaque bascule passe par une modale de confirmation : elle quitte
 * l'application courante, ce n'est pas une navigation anodine.
 *
 * @param {object}  props
 * @param {{[key: string]: boolean}|null|undefined} props.portalAccess - Espaces autorisés.
 * @param {string}  [props.currentKey] - Espace courant.
 * @param {"header"|"icon"} [props.variant] - Gabarit du logo.
 * @param {"bottom-start"|"right-start"} [props.placement] - Ancrage du tiroir
 *   (barre latérale repliée = `right-start`, sinon le tiroir sortirait de l'écran).
 * @param {string}  [props.homeTo] - Route du logo ; sans valeur, logo non cliquable.
 * @param {string}  [props.className] - Classes additionnelles.
 * @returns {JSX.Element}
 */
export function PortalSwitcher({
  portalAccess,
  currentKey = CURRENT_PORTAL,
  variant = "header",
  placement = "bottom-start",
  homeTo,
  className = "",
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [pendingPortal, setPendingPortal] = useState(null);
  const containerRef = useRef(null);

  const sizeKey = resolveLogoBox(variant);
  const portals = resolveSwitchablePortals(portalAccess, currentKey);
  const currentPortal = PORTALS[currentKey];
  const hasChoices = portals.length > 0;

  // --- Fermeture au clic extérieur / à la touche Échap ---
  useEffect(() => {
    if (!isOpen) return undefined;

    const handlePointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const confirmSwitch = () => {
    if (!pendingPortal) return;

    writeActivePortal(pendingPortal.key);
    window.location.assign(pendingPortal.switchUrl);
  };

  const brand = (
    <img
      src={currentPortal.image}
      alt={currentPortal.label}
      className={`${LOGO_BOX[sizeKey]} shrink-0 transition-transform duration-200 ${
        sizeKey === "icon" ? "object-cover object-left" : "object-contain object-left"
      }`}
    />
  );

  return (
    <div
      ref={containerRef}
      className={`relative ${
        variant === "icon" ? "flex flex-col items-center" : "flex items-center"
      } ${className}`}
    >
      {homeTo ? (
        <Link
          to={homeTo}
          aria-label={currentPortal.label}
          className="flex items-center rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#800020]/40"
        >
          {brand}
        </Link>
      ) : (
        brand
      )}

      {hasChoices && (
        <button
          type="button"
          onClick={() => setIsOpen((previous) => !previous)}
          aria-haspopup="menu"
          aria-expanded={isOpen}
          aria-label="Changer d'espace GIGET"
          title="Changer d'espace"
          className="inline-flex h-10 w-8 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-[#800020]/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#800020]/40"
          style={{ color: GIGET_BORDEAUX }}
        >
          <ChevronDown
            size={24}
            strokeWidth={2.5}
            className={`transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
          />
        </button>
      )}

      {hasChoices && (
        <div
          role="menu"
          aria-hidden={!isOpen}
          className={`absolute z-50 flex flex-col gap-1 overflow-hidden rounded-b-[8px] bg-white p-1 shadow-xl transition-all duration-200 ease-out ${
            DRAWER_WIDTH
          } ${
            placement === "right-start"
              ? "left-full top-0 ml-2 origin-left"
              : "left-0 top-full mt-2 origin-top"
          } ${
            isOpen
              ? "visible scale-100 opacity-100"
              : "pointer-events-none invisible scale-y-0 opacity-0"
          }`}
        >
          {portals.map((portal) => (
            <button
              key={portal.key}
              type="button"
              role="menuitem"
              tabIndex={isOpen ? 0 : -1}
              onClick={() => {
                setIsOpen(false);
                setPendingPortal(portal);
              }}
              aria-label={`Ouvrir ${portal.label}`}
              title={portal.label}
              className="group block w-full rounded-xl border border-slate-200 bg-white px-1 py-1 shadow-md transition-all duration-200 hover:border-[#800020] hover:bg-[#faf5f6] hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#800020]/40"
            >
              <img
                src={portal.image}
                alt={portal.label}
                className="h-auto w-full object-contain transition-transform duration-200 group-hover:scale-[1.03]"
              />
            </button>
          ))}
        </div>
      )}

      <AlertDialog open={Boolean(pendingPortal)} onOpenChange={() => setPendingPortal(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            {pendingPortal && (
              <img
                src={pendingPortal.image}
                alt={pendingPortal.label}
                className="mx-auto mb-2 h-12 w-auto max-w-[220px] object-contain"
              />
            )}
            <AlertDialogTitle>Changer d'espace</AlertDialogTitle>
            <AlertDialogDescription>
              Vous allez ouvrir votre espace{" "}
              <span className="font-semibold text-slate-900">{pendingPortal?.label}</span>. Vous y
              serez connecté automatiquement, sans ressaisir vos identifiants.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmSwitch}
              style={{ backgroundColor: GIGET_BORDEAUX }}
              className="hover:opacity-90"
            >
              Ouvrir {pendingPortal?.label}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default PortalSwitcher;
