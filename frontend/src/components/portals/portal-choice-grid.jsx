import { Loader2 } from "lucide-react";
import { PORTAL_KEYS, PORTAL_ORDER, PORTALS } from "@/config/portals";

/**
 * Largeur du logo dans sa case.
 *
 * Les trois wordmarks n'ont pas la même longueur : « VIAE DOMO GIGET », plus
 * long, paraît plus petit à largeur égale. On agrandit donc son logo pour que
 * les trois propositions s'équilibrent visuellement.
 */
const TILE_LOGO_WIDTH = Object.freeze({
  [PORTAL_KEYS.GIGET]: "w-4/5",
  [PORTAL_KEYS.VIAEDOMO]: "w-full",
  [PORTAL_KEYS.API_GIGET]: "w-4/5",
});

/** Accent visuel de chaque espace (repris des anciens boutons de portail). */
const TILE_ACCENT = Object.freeze({
  [PORTAL_KEYS.GIGET]: "hover:border-[#f50a0a] hover:ring-[#f50a0a]/25",
  [PORTAL_KEYS.VIAEDOMO]: "hover:border-[#1f4fff] hover:ring-[#1f4fff]/25",
  [PORTAL_KEYS.API_GIGET]: "hover:border-[#800020] hover:ring-[#800020]/25",
});

/**
 * Grille de choix d'espace : 4 cases carrées.
 *
 * Les 3 espaces de l'écosystème occupent les 3 premières cases (logo seul,
 * activées uniquement si l'espace est autorisé), la 4ᵉ est un emplacement
 * réservé, grisé et inerte, pour un futur espace.
 *
 * @param {object} props
 * @param {{[key: string]: boolean}|null|undefined} props.permissions - Espaces autorisés.
 * @param {(key: string) => void} props.onSelectPortal - Ouverture de l'espace choisi.
 * @param {string[]} [props.disabledKeys] - Espaces à désactiver malgré l'autorisation.
 * @param {string|null} [props.busyKey] - Espace en cours d'ouverture (spinner).
 * @param {string} [props.className] - Classes additionnelles.
 * @returns {JSX.Element}
 */
export function PortalChoiceGrid({
  permissions,
  onSelectPortal,
  disabledKeys = [],
  busyKey = null,
  className = "",
}) {
  const isBusy = Boolean(busyKey);

  return (
    <div className={`grid grid-cols-2 gap-3 sm:gap-4 ${className}`}>
      {PORTAL_ORDER.map((key) => {
        const portal = PORTALS[key];
        const allowed = permissions?.[key] === true && !disabledKeys.includes(key);
        const busy = busyKey === key;

        return (
          <button
            key={key}
            type="button"
            onClick={() => onSelectPortal?.(key)}
            disabled={!allowed || isBusy}
            aria-label={
              allowed ? `Accéder à ${portal.label}` : `${portal.label} — accès non autorisé`
            }
            title={portal.label}
            className={`relative flex aspect-square items-center justify-center rounded-2xl border p-4 transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#800020]/40 ${
              allowed
                ? `cursor-pointer border-slate-200 bg-white ring-2 ring-transparent hover:scale-[1.02] hover:bg-slate-50 active:scale-[0.99] ${TILE_ACCENT[key] || ""}`
                : "cursor-not-allowed border-slate-200 bg-slate-50 opacity-40"
            } ${isBusy && !busy ? "opacity-50" : ""}`}
          >
            <img
              src={portal.image}
              alt={portal.label}
              className={`${TILE_LOGO_WIDTH[key] || "w-4/5"} object-contain`}
            />
            {busy && (
              <span className="absolute inset-0 flex items-center justify-center rounded-2xl bg-white/70">
                <Loader2 className="h-6 w-6 animate-spin text-[#800020]" aria-hidden="true" />
              </span>
            )}
          </button>
        );
      })}

      {/* 4ᵉ case : emplacement réservé, inerte, pour un futur espace. */}
      <div
        aria-hidden="true"
        title="Emplacement réservé"
        className="flex aspect-square select-none items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-100/70 text-2xl font-light text-slate-400"
      >
        +
      </div>
    </div>
  );
}

export default PortalChoiceGrid;
