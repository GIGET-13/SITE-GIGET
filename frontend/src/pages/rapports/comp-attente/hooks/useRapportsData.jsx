import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { toast } from "@/components/toast";
import { getApiErrorMessage, readApiErrorMessage } from "@/utils/api-error";
import { syncPendingReserves } from "@/pages/reserves/shared/reserves-api";
import { usePaginatedRapports } from "../../shared/use-paginated-rapports";

/** Extensions porteuses de réserves, et plafond d'analyse par appel. */
const RESERVE_EXCEL_EXTENSIONS = ["xlsx", "xls", "xlsm", "xlsb"];
const RESERVE_SYNC_BATCH = 25;

function hasReserveWorkbook(rapport) {
  return (rapport?.extensions || []).some((extension) =>
    RESERVE_EXCEL_EXTENSIONS.includes(String(extension || "").toLowerCase())
  );
}

export const useRapportsData = () => {
  const [scanning, setScanning] = useState(false);
  const [syncingReserves, setSyncingReserves] = useState(false);
  // Garde le rattrapage automatique à une seule exécution par montage.
  const reserveSyncTriggeredRef = useRef(false);
  const [fileErrors, setFileErrors] = useState([]);
  const [fileSuccesses, setFileSuccesses] = useState([]);
  const [activeTab, setActiveTab] = useState("valides");
  const [scanDialogOpen, setScanDialogOpen] = useState(false);
  // Gérer les résultats du scan localement sans utiliser le contexte
  const [scanResults, setScanResults] = useState({
    valides: [],
    invalides: [],
  });
  const [selectedFiles, setSelectedFiles] = useState({});
  const [allSelected, setAllSelected] = useState(false);
  const [expandedAdherents, setExpandedAdherents] = useState({});
  const {
    loaded,
    isLoading,
    rapports,
    filterOptions,
    filters,
    searchQuery,
    sortConfig,
    pagination,
    setRapports,
    refreshData: refreshRapports,
    onFiltersChange,
    onSearchQueryChange,
    onSortChange,
    onPageChange,
    onPageSizeChange,
  } = usePaginatedRapports({
    statuses: [0],
    initialSort: { key: "date", direction: "desc" },
    errorTitle: "Erreur de chargement",
    errorDescription: "Impossible de charger les rapports en attente",
  });

  // Rattrapage automatique : les rapports enregistrés avant l'ajout de la
  // fonctionnalité n'ont pas de `reserve_checked_at` et la colonne « Réserve »
  // resterait vide. Une seule passe bornée par montage, sans bloquer la liste.
  useEffect(() => {
    if (!loaded || isLoading || reserveSyncTriggeredRef.current) {
      return;
    }

    const pendingIds = rapports
      .filter((rapport) => hasReserveWorkbook(rapport) && !rapport.reserve_checked_at)
      .map((rapport) => rapport._id)
      .slice(0, RESERVE_SYNC_BATCH);

    if (pendingIds.length === 0) {
      return;
    }

    reserveSyncTriggeredRef.current = true;
    let cancelled = false;
    setSyncingReserves(true);

    syncPendingReserves({ rapportIds: pendingIds })
      .then((data) => {
        if (cancelled || (data?.processed || 0) === 0) {
          return undefined;
        }

        return refreshRapports();
      })
      .catch((error) => {
        console.error("Rattrapage des réserves impossible :", error);
      })
      .finally(() => {
        // Toujours libérer l'indicateur : le rafraîchissement de la liste
        // relance l'effet (nouvelles données) et invaliderait `cancelled`.
        setSyncingReserves(false);
      });

    return () => {
      cancelled = true;
    };
  }, [loaded, isLoading, rapports, refreshRapports]);

  const handleSyncReserves = useCallback(async () => {
    const rapportIds = rapports
      .filter((rapport) => hasReserveWorkbook(rapport))
      .map((rapport) => rapport._id)
      .slice(0, RESERVE_SYNC_BATCH);

    if (rapportIds.length === 0) {
      toast.info("Aucune réserve à synchroniser", {
        description: "Aucun rapport porteur d'un classeur Excel sur cette page.",
      });
      return;
    }

    setSyncingReserves(true);

    try {
      const data = await syncPendingReserves({ rapportIds });
      await refreshRapports();
      toast.success("Synchronisation terminée", {
        description: `${data?.processed || 0} rapport(s) analysé(s).`,
      });
    } catch (error) {
      console.error("Synchronisation des réserves impossible :", error);
      toast.error("Synchronisation impossible", {
        description:
          getApiErrorMessage(error) || "Une erreur est survenue lors de l'analyse des réserves.",
      });
    } finally {
      setSyncingReserves(false);
    }
  }, [rapports, refreshRapports]);

  const handleScan = async () => {
    try {
      setScanning(true);
      const response = await axios.get(
        "/api/rapports/scan-aa-site"
      );

      // Initialiser les sélections pour les fichiers valides
      const initialSelections = {};
      response.data.valides.forEach((file) => {
        initialSelections[file.name] = false;
      });

      // Initialiser l'état d'expansion des accordéons par adhérent
      const adherents = [
        ...new Set(response.data.valides.map((file) => file.adherent)),
      ];
      const initialExpandedState = {};
      adherents.forEach((adherent) => {
        if (adherent) initialExpandedState[adherent] = true;
      });

      // Déterminer l'onglet actif en fonction des résultats
      if (
        response.data.valides.length === 0 &&
        response.data.invalides.length > 0
      ) {
        setActiveTab("invalides");
      } else {
        setActiveTab("valides");
      }

      setScanResults(response.data);
      setSelectedFiles(initialSelections);
      setAllSelected(false);
      setExpandedAdherents(initialExpandedState);
      setScanDialogOpen(true);
    } catch (error) {
      console.error("Erreur lors du scan:", error);
      toast.error("Erreur de scan", {
        description: "Impossible de scanner les fichiers sur AA Site",
      });
    } finally {
      setScanning(false);
    }
  };

  const toggleSelectFile = (fileName) => {
    setSelectedFiles((prev) => ({
      ...prev,
      [fileName]: !prev[fileName],
    }));
  };

  const toggleSelectAll = () => {
    const newAllSelected = !allSelected;
    setAllSelected(newAllSelected);

    const newSelectedFiles = {};
    scanResults.valides.forEach((file) => {
      newSelectedFiles[file.name] = newAllSelected;
    });

    setSelectedFiles(newSelectedFiles);
  };

  const toggleSelectByAdherent = (adherent) => {
    const adherentFiles = scanResults.valides.filter(
      (file) => file.adherent === adherent
    );
    const allSelected = adherentFiles.every((file) => selectedFiles[file.name]);

    const newSelectedFiles = { ...selectedFiles };
    adherentFiles.forEach((file) => {
      newSelectedFiles[file.name] = !allSelected;
    });

    setSelectedFiles(newSelectedFiles);
  };

  const handleSave = async () => {
    const selectedFileNames = Object.keys(selectedFiles).filter(
      (k) => selectedFiles[k]
    );
    if (!selectedFileNames.length) {
      toast.error("Erreur", {
        description: "Veuillez sélectionner au moins un fichier",
      });
      return;
    }

    const filesToRegister = scanResults.valides.filter((f) =>
      selectedFileNames.includes(f.name)
    );
    setScanning(true);

    try {
      // on force axios à toujours renvoyer la réponse au try, même si success:false
      const response = await axios.post(
        "/api/rapports/register-aa-site",
        filesToRegister
      );
      const data = response.data;

      // on rafraîchit la liste quoi qu'il arrive
      await refreshRapports();
      setScanDialogOpen(false);

      // traitement du JSON
      setFileErrors(data.errors || []);
      setFileSuccesses(data.successes || []);

      if (data.success) {
        const msg = data.errorCount
          ? data.message
          : `${data.insertedCount} fichier(s) enregistré(s) avec succès`;
        toast.success("Traitement terminé", { description: msg });
      } else {
        // success:false mais code HTTP 200
        toast.error("Erreur d'enregistrement", { description: readApiErrorMessage(data) });
      }
    } catch (error) {
      console.error("Erreur lors de l'enregistrement:", error);

      // Si l'API renvoie un 4xx/5xx avec un body JSON
      if (error.response?.data) {
        const data = error.response.data;
        setFileErrors(data.errors || []);
        setFileSuccesses(data.successes || []);

        toast.error("Erreur d'enregistrement", {
          description: readApiErrorMessage(data) || "Erreur côté serveur",
        });
      } else {
        // vrai cas d'erreur technique
        setFileErrors([
          {
            file: "Erreur système",
            error: "Une erreur technique est survenue lors de l'enregistrement",
            type: "SYSTEM",
          },
        ]);
        setFileSuccesses([]);

        toast.error("Erreur technique", {
          description:
            "Une erreur est survenue lors de l'enregistrement des fichiers",
        });
      }
      setScanDialogOpen(false);
    } finally {
      setScanning(false);
    }
  };

  return {
    loaded,
    isLoading,
    rapports,
    filterOptions,
    filters,
    searchQuery,
    sortConfig,
    pagination,
    scanning,
    syncingReserves,
    handleSyncReserves,
    fileErrors,
    fileSuccesses,
    scanDialogOpen,
    scanResults,
    activeTab,
    selectedFiles,
    allSelected,
    expandedAdherents,
    setFileErrors,
    setFileSuccesses,
    setScanDialogOpen,
    setScanResults,
    handleScan,
    handleSave,
    toggleSelectFile,
    toggleSelectAll,
    toggleSelectByAdherent,
    setActiveTab,
    setExpandedAdherents,
    setRapports,
    refreshData: refreshRapports, // Exposer la fonction de rafraîchissement
    onFiltersChange,
    onSearchQueryChange,
    onSortChange,
    onPageChange,
    onPageSizeChange,
  };
};
