import { toast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { getApiErrorMessage } from "@/utils/api-error";
import { Download, FileSpreadsheet } from "lucide-react";
import React, { useState } from "react";
import { downloadMergedRapportFiles, downloadRapportFiles } from "../shared/reserves-api";

function resolveRapportIds(rows, view) {
  return rows
    .flatMap((row) => {
      if (view === "appareils") {
        return Array.isArray(row.rapports) ? row.rapports : [];
      }

      return view === "lignes" ? row.parent?.rapport : row.rapport;
    })
    .filter(Boolean)
    .map((value) => String(value));
}

/**
 * Actions groupées de l'espace « Réserves » : téléchargement individuel des
 * classeurs et PDF des visites sélectionnées (ZIP), puis téléchargement d'un
 * classeur Excel unique fusionnant les lignes de leurs classeurs.
 *
 * @param {{rows: object[], selectedIds: string[], view: "visites"|"lignes"|"appareils"}} props
 */
export function ReserveBulkActions({ rows = [], selectedIds = [], view = "visites" }) {
  const [downloading, setDownloading] = useState(false);
  const [merging, setMerging] = useState(false);

  const selectedRows = rows.filter((row) => selectedIds.includes(row._id));
  const rapportIds = [...new Set(resolveRapportIds(selectedRows, view))];
  const hasSelection = selectedRows.length > 0;

  const handleDownloadFiles = async () => {
    if (rapportIds.length === 0) {
      toast.error("Aucun fichier à télécharger", {
        description: "Sélectionnez au moins une visite comportant un rapport.",
      });
      return;
    }

    setDownloading(true);
    try {
      const count = await downloadRapportFiles({ rapportIds });
      toast.success("Téléchargement lancé", {
        description: `${count} rapport(s) — classeurs et PDF disponibles dans le ZIP.`,
      });
    } catch (error) {
      console.error("Erreur de téléchargement des fichiers :", error);
      toast.error("Téléchargement impossible", {
        description:
          getApiErrorMessage(error) || "Les fichiers des rapports n'ont pas pu être récupérés.",
      });
    } finally {
      setDownloading(false);
    }
  };

  const handleDownloadMerged = async () => {
    if (rapportIds.length === 0) {
      toast.error("Aucun classeur à fusionner", {
        description: "Sélectionnez au moins une visite comportant un rapport.",
      });
      return;
    }

    setMerging(true);
    try {
      const { merged, skipped } = await downloadMergedRapportFiles({ rapportIds });
      toast.success("Classeur fusionné téléchargé", {
        description:
          skipped > 0
            ? `${merged} classeur(s) fusionné(s), ${skipped} rapport(s) sans classeur.`
            : `${merged} classeur(s) fusionné(s).`,
      });
    } catch (error) {
      console.error("Erreur de fusion des classeurs :", error);
      toast.error("Fusion impossible", {
        description: error?.message || "Les classeurs des rapports n'ont pas pu être fusionnés.",
      });
    } finally {
      setMerging(false);
    }
  };

  return (
    <div className="flex flex-wrap justify-end gap-2">
      <Button
        variant="outline"
        onClick={handleDownloadFiles}
        disabled={!hasSelection || downloading}
        className="gap-2"
        title="Classeurs Excel et PDF des visites sélectionnées, dans une archive ZIP."
      >
        <Download className="h-4 w-4" />
        Télécharger les fichiers individuellement ({rapportIds.length})
      </Button>
      <Button
        onClick={handleDownloadMerged}
        disabled={!hasSelection || merging}
        className="gap-2 bg-blue-600 hover:bg-blue-700"
        title="Un seul classeur Excel : les lignes des classeurs sélectionnés, réunies sous un unique en-tête."
      >
        <FileSpreadsheet className="h-4 w-4" />
        Télécharger les fichiers fusionnés ({rapportIds.length})
      </Button>
    </div>
  );
}
