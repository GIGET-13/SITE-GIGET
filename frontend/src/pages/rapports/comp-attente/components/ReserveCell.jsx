import { Badge } from "@/components/ui/badge";
import { useState } from "react";

/** Nombre de lignes affichées quand la cellule est repliée. */
const COLLAPSED_LINES = 3;

/**
 * Cellule « Réserve » de la liste des rapports en attente.
 *
 * Le `TableCell` du datatable impose `whitespace-nowrap overflow-hidden` :
 * toutes les classes de retour à la ligne sont donc posées ici, sur un
 * conteneur interne, pour que les libellés s'affichent sur plusieurs lignes.
 *
 * La hauteur est plafonnée ; s'il y a plus de lignes, un bouton « … » centré en
 * bas de la cellule permet d'agrandir (puis de replier).
 *
 * @param {{row: object}} props
 */
export const ReserveCell = ({ row }) => {
  const [expanded, setExpanded] = useState(false);

  const detected = row?.reserve_detected === true;
  const status = row?.reserve_sync_status || "none";
  const message = row?.reserve_sync_message || "";
  const items = Array.isArray(row?.reserve_items) ? row.reserve_items : [];
  const totalLines = row?.reserve_lines || items.length || 0;

  if (!detected) {
    if (status === "no_file") {
      return (
        <span
          className="inline-flex items-center rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-xs text-amber-800 whitespace-normal"
          title={message || "Aucun classeur Excel trouvé pour ce rapport"}
        >
          Classeur introuvable
        </span>
      );
    }

    if (status === "error") {
      return (
        <span
          className="inline-flex items-center rounded border border-red-300 bg-red-50 px-1.5 py-0.5 text-xs text-red-800 whitespace-normal"
          title={message || "Lecture du classeur impossible"}
        >
          Lecture Excel impossible
        </span>
      );
    }

    return (
      <span className="text-xs text-muted-foreground" title={message}>
        —
      </span>
    );
  }

  const synced = status === "synced";
  const visibleItems = expanded ? items : items.slice(0, COLLAPSED_LINES);
  const hasMore = items.length > COLLAPSED_LINES;

  return (
    <div className="flex flex-col gap-1 whitespace-normal break-words">
      {/*
        Le badge « Synchro » est volontairement retiré : une réserve déjà
        synchronisée affiche directement son détail. Seul le besoin
        d'association (prestataire/adhérent) reste signalé.
      */}
      {!synced ? (
        <div className="flex items-center gap-1">
          <Badge
            className="bg-amber-100 text-amber-800 border-amber-300"
            variant="outline"
            title={message || undefined}
          >
            À associer ({totalLines})
          </Badge>
        </div>
      ) : null}

      {items.length > 0 ? (
        <div className="relative">
          <ul
            className={`space-y-0.5 text-xs leading-4 ${
              expanded ? "" : "max-h-[3.75rem] overflow-hidden"
            }`}
          >
            {visibleItems.map((line, index) => (
              <li key={`${line.type}-${index}`} className="flex gap-1">
                <span
                  className={
                    line.type === "contrat"
                      ? "shrink-0 font-medium text-blue-600"
                      : "shrink-0 font-medium text-purple-600"
                  }
                >
                  {line.type === "contrat" ? "[contrat]" : "[propriétaire]"}
                </span>
                <span className="text-gray-700">{line.description}</span>
              </li>
            ))}
          </ul>

          {hasMore ? (
            <button
              type="button"
              onClick={() => setExpanded((value) => !value)}
              aria-label={expanded ? "Replier les réserves" : "Afficher toutes les réserves"}
              title={expanded ? "Replier" : `Afficher les ${items.length} réserves`}
              className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 rounded-full border bg-white px-2 text-[10px] leading-4 text-blue-700 shadow-sm hover:bg-blue-50"
            >
              {expanded ? "réduire" : "…"}
            </button>
          ) : null}
        </div>
      ) : (
        <span className="text-xs text-muted-foreground" title={message}>
          {totalLines > 0
            ? `${totalLines} réserve(s) — détail en cours de chargement`
            : message || "Réserves détectées"}
        </span>
      )}
    </div>
  );
};
