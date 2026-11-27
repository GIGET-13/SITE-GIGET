import { Datatable } from "@/components/datatable/datatable";
import { useRapportsData } from "./comp-attente/hooks/useRapportsData";
import { ScanButton } from "./comp-attente/components/ScanButton";
import { InfoBanner } from "./comp-attente/components/InfoBanner";
import { ScanDialog } from "./comp-attente/components/ScanDialog";
import { tableColumns as initialTableColumns } from "./comp-attente/config/tableColumns"; // Renommer pour modification
import { filterConfig } from "./comp-attente/config/filterConfig";
import { ScanContext } from "./comp-attente/context/ScanContext";
import { useCallback, useState, useMemo, useEffect } from "react";
import axios from "axios";
import { getApiErrorMessage } from "@/utils/api-error";
import { RapportsContext } from "./comp-attente/config/tableColumns";
import { RapportEditDialog } from "./comp-attente/components/RapportEditDialog";
import { useSelection } from "@/context/datatable/selection-context";
import { Button } from "@/components/ui/button";
import { SelectItem } from "@/components/ui/select";
import { Trash2, FileIcon, RefreshCw } from "lucide-react"; // Ajouter FileIcon ici
import { SelectionProvider } from "@/context/datatable/selection-context";
import { toast } from "@/components/toast";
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

// Définition de RapportsEnAttenteContent en dehors de RapportsEnAttente
const RapportsEnAttenteContent = (props) => {
  const {
    rapports,
    isLoading,
    filterConfig,
    filterOptions,
    tableColumns,
    filters,
    searchQuery,
    sortConfig,
    pagination,
    onFiltersChange,
    onSearchQueryChange,
    onSortChange,
    onPageChange,
    onPageSizeChange,
    quickDialogOpen,
    setQuickDialogOpen,
    quickStatus,
    setQuickStatus,
    quickLoading,
    setQuickLoading,
    handleScan,
    scanning,
    syncingReserves,
    handleSyncReserves,
    setFileErrors, // Ajout de ces deux props dans la déstructuration
    setFileSuccesses, // pour les rendre disponibles
    isRapportEditDialogOpen,
    setIsRapportEditDialogOpen,
    // currentEditedRapportId, // Non utilisé directement, mais rapportPourDialogue l'est
    setCurrentEditedRapportId,
    rapportPourDialogue,
    refreshData,
  } = props;

  const selection = useSelection();
  const selectedRows =
    selection && Array.isArray(selection.selectedRows)
      ? selection.selectedRows
      : [];
  const clearSelection =
    selection && typeof selection.clearSelection === "function"
      ? selection.clearSelection
      : () => { };

  const selectedRapports = useMemo(
    () => rapports.filter((r) => selectedRows.includes(r._id)),
    [rapports, selectedRows]
  );

  const renderQuickBadges = (extensions) => {
    if (!extensions || extensions.length === 0) return null;
    return extensions.map((ext, i) => {
      const lowerExt = ext.toLowerCase();
      let badgeClass = "bg-gray-600 text-white"; // Default
      if (lowerExt === "pdf") {
        badgeClass = "bg-red-600 text-white";
      } else if (["xls", "xlsx", "xlsm", "xlsb"].includes(lowerExt)) {
        badgeClass = "bg-green-600 text-white";
      }
      return (
        <span
          key={i}
          className={`inline-block rounded px-2 py-0.5 text-xs font-semibold mr-1 ${badgeClass}`}
        >
          {ext.toUpperCase()}
        </span>
      );
    });
  };

  const handleProcessNextRapport = (processedRapportId) => {
    // Si aucun rapport n'est sélectionné (traitement global), traiter tous les rapports en attente
    if (selectedRows.length === 0) {
      // Filtrer pour obtenir tous les rapports en attente (status 0) à l'exception de celui qu'on vient de traiter
      const allPendingRapports = rapports.filter(
        (r) => r.status === 0 && r._id !== processedRapportId
      );

      if (allPendingRapports.length > 0) {
        setCurrentEditedRapportId(allPendingRapports[0]._id);
      } else {
        setIsRapportEditDialogOpen(false);
        setCurrentEditedRapportId(null);
        toast.info("Terminé", {
          description: "Tous les rapports en attente ont été traités.",
        });
      }
      return;
    }

    // Traitement des rapports sélectionnés
    const selectedRapportsIds = rapports
      .filter(
        (r) => selectedRows.includes(r._id) && r._id !== processedRapportId
      )
      .map((r) => r._id);

    if (selectedRapportsIds.length > 0) {
      setCurrentEditedRapportId(selectedRapportsIds[0]);
    } else {
      setIsRapportEditDialogOpen(false);
      setCurrentEditedRapportId(null);
      toast.info("Terminé", {
        description: "Tous les rapports sélectionnés ont été traités.",
      });
      // Effacer la sélection après avoir terminé
      clearSelection();
    }
  };

  const remainingCountForDialog = useMemo(() => {
    if (!rapportPourDialogue) return 0;

    // Si aucun rapport n'est sélectionné, compter tous les rapports en attente
    if (selectedRows.length === 0) {
      return rapports.filter(
        (r) => r.status === 0 && r._id !== rapportPourDialogue._id
      ).length;
    }

    // Sinon, compter les rapports sélectionnés restants
    return selectedRows.filter((id) => id !== rapportPourDialogue._id).length;
  }, [rapportPourDialogue, selectedRows, rapports]);

  useEffect(() => {
    if (quickDialogOpen) {
      const initial = {};
      selectedRapports.forEach((r) => {
        initial[r._id] = "1";
      });
      setQuickStatus(initial);
    }
  }, [quickDialogOpen, selectedRapports, setQuickStatus]);

  const handleQuickStatusChange = (id, value) => {
    setQuickStatus((prev) => ({ ...prev, [id]: value }));
  };

  const handleQuickStatusAll = (value) => {
    const all = {};
    selectedRapports.forEach((r) => {
      all[r._id] = value;
    });
    setQuickStatus(all);
  };

  const handleQuickValidate = async () => {
    setQuickLoading(true);
    let successCount = 0;
    let errorCount = 0;
    // Les rapports porteurs d'une réserve non associée ne peuvent pas être
    // validés : on les écarte du lot et on les signale explicitement plutôt que
    // de produire un échec global silencieux.
    const blockedRapports = [];
    const processableRapports = selectedRapports.filter((r) => {
      const targetStatus = parseInt(quickStatus[r._id] || "1", 10);
      const isValidation = targetStatus === 1 || targetStatus === 3;
      const needsAssociation =
        r.reserve_detected === true && r.reserve_sync_status !== "synced";

      if (isValidation && needsAssociation) {
        blockedRapports.push(r);
        return false;
      }

      return true;
    });

    const totalToProcess = processableRapports.length;

    try {
      const results = await Promise.allSettled(
        processableRapports.map(async (r) => {
          const payload = {
            status: parseInt(quickStatus[r._id] || "1", 10), // Assurer une valeur par défaut si quickStatus[r._id] est undefined
            errors: [], // Le traitement rapide ne gère pas les erreurs pour l'instant
          };
          return axios.post(
            `/api/rapports/${r._id}/status`,
            payload
          );
        })
      );

      results.forEach((result) => {
        if (result.status === "fulfilled" && result.value.data.success) {
          successCount++;
        } else {
          errorCount++;
          // Vous pourriez vouloir logger result.reason ou result.value.data.message ici
          console.error(
            "Erreur lors du traitement d'un rapport:",
            result.status === "rejected" ? result.reason : result.value.data
          );
        }
      });

      if (blockedRapports.length > 0) {
        toast.warn(
          `${blockedRapports.length} rapport(s) ignoré(s) : association prestataire/adhérent requise`,
          {
            description:
              "Ouvrez ces rapports pour associer le prestataire et l'adhérent de la réserve détectée, puis validez.",
          },
        );
      }

      if (totalToProcess === 0) {
        toast.info(
          blockedRapports.length > 0 ? "Aucun rapport traitable" : "Aucun rapport sélectionné",
          {
            description:
              blockedRapports.length > 0
                ? "Tous les rapports sélectionnés attendent une association de réserve."
                : "Veuillez sélectionner des rapports à traiter.",
          },
        );
      } else if (errorCount > 0 && successCount > 0) {
        toast.warn("Traitement partiel", {
          description: `${successCount} rapport(s) traité(s) avec succès, ${errorCount} avec erreur(s).`,
        });
      } else if (errorCount > 0 && successCount === 0) {
        toast.error("Échec du traitement", {
          description: `Impossible de traiter les ${errorCount} rapport(s) sélectionné(s).`,
        });
      } else if (successCount > 0 && errorCount === 0) {
        toast.success("Traitement réussi", {
          description: `${successCount} rapport(s) traité(s) avec succès.`,
        });
      }

      if (successCount > 0 || errorCount > 0) {
        // Rafraîchir et nettoyer seulement si quelque chose a été tenté
        await refreshData();
        clearSelection(); // Ceci devrait vider selectedRows et mettre à jour le bouton
      }
      setQuickDialogOpen(false); // Toujours fermer le dialogue
    } catch (e) {
      // Ce catch est pour des erreurs globales inattendues (ex: problème réseau avant les requêtes)
      console.error("Erreur critique lors du traitement rapide:", e);
      toast.error("Erreur critique", {
        description:
          "Une erreur inattendue est survenue lors du traitement rapide.",
      });
    } finally {
      setQuickLoading(false);
    }
  };

  return (
    <div>
      <div className="overflow-x-auto">
        {" "}
        {/* Ajout du div avec overflow-x-auto */}
        <Datatable
          title="Rapports En Attente"
          columns={tableColumns} // Utilise directement la prop
          data={rapports} // Datatable utilisera cette donnée pour l'affichage et les filtres
          filterConfig={filterConfig}
          serverSide
          externalFilterOptions={filterOptions}
          filters={filters}
          onFiltersChange={onFiltersChange}
          searchQuery={searchQuery}
          onSearchQueryChange={onSearchQueryChange}
          sortConfig={sortConfig}
          onSortChange={onSortChange}
          pagination={pagination}
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange}
          loading={isLoading}
          actions={() => (
            // actions reçoit selectedRows du contexte de Datatable (qui sera le même)
            <>
              <div className="flex items-center mr-auto gap-2">
                <Button
                  className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white transition disabled:opacity-60 disabled:bg-green-600 disabled:cursor-not-allowed"
                  disabled={selectedRows.length === 0}
                  onClick={() => {
                    // Trouver le premier rapport sélectionné
                    if (selectedRows.length > 0) {
                      const selectedRapportsList = rapports.filter((r) =>
                        selectedRows.includes(r._id)
                      );
                      if (selectedRapportsList.length > 0) {
                        // Stocker la liste complète des rapports sélectionnés pour le traitement
                        setCurrentEditedRapportId(selectedRapportsList[0]._id);
                        setIsRapportEditDialogOpen(true);
                      }
                    }
                  }}
                  variant="default"
                  style={{
                    boxShadow:
                      selectedRows.length === 0
                        ? "none"
                        : "0 2px 8px rgba(22,163,74,0.15)",
                  }}
                >
                  <FileIcon size={18} className="mb-[2px]" />
                  Traiter la sélection
                  {selectedRows.length > 0 ? ` (${selectedRows.length})` : ""}
                </Button>
              </div>
              <Button
                type="button"
                variant="outline"
                className="flex items-center gap-2"
                disabled={syncingReserves}
                onClick={handleSyncReserves}
                title="Analyser les classeurs Excel des rapports affichés et enregistrer leurs réserves"
              >
                <RefreshCw size={16} className={syncingReserves ? "animate-spin" : ""} />
                {syncingReserves ? "Synchronisation…" : "Synchroniser les réserves"}
              </Button>
              <ScanButton
                onScan={handleScan}
                scanning={scanning}
                setFileErrors={setFileErrors}
                setFileSuccesses={setFileSuccesses}
              />
            </>
          )}
        />
      </div>{" "}
      {/* Fin du div avec overflow-x-auto */}
      {isRapportEditDialogOpen && rapportPourDialogue && (
        <RapportEditDialog
          open={isRapportEditDialogOpen}
          onOpenChange={(open) => {
            setIsRapportEditDialogOpen(open);
            if (!open) {
              setCurrentEditedRapportId(null);
            }
          }}
          rapport={rapportPourDialogue}
          onRapportUpdated={refreshData}
          remainingCount={remainingCountForDialog}
          onNextRapport={handleProcessNextRapport}
        >
          <SelectItem
            value="1"
            onValueChange={handleQuickStatusAll}
            className="w-[200px]"
          >
            Valide sans mail
          </SelectItem>
        </RapportEditDialog>
      )}
    </div>
  );
};

export const RapportsEnAttente = () => {
  const {
    loaded,
    isLoading,
    rapports,
    scanning,
    fileErrors,
    fileSuccesses,
    scanDialogOpen,
    scanResults,
    activeTab,
    filterOptions,
    filters,
    searchQuery,
    sortConfig,
    pagination,
    selectedFiles,
    allSelected,
    expandedAdherents,
    setFileErrors,
    setFileSuccesses,
    setScanDialogOpen,
    handleScan,
    handleSave,
    syncingReserves,
    handleSyncReserves,
    toggleSelectFile,
    toggleSelectAll,
    toggleSelectByAdherent,
    setActiveTab,
    setExpandedAdherents,
    setScanResults,
    setRapports,
    refreshData,
    onFiltersChange,
    onSearchQueryChange,
    onSortChange,
    onPageChange,
    onPageSizeChange,
  } = useRapportsData();

  const [isRapportEditDialogOpen, setIsRapportEditDialogOpen] = useState(false);
  const [currentEditedRapportId, setCurrentEditedRapportId] = useState(null);

  const [quickDialogOpen, setQuickDialogOpen] = useState(false);
  const [quickStatus, setQuickStatus] = useState({});
  const [quickLoading, setQuickLoading] = useState(false);

  // États et fonctions pour la suppression déplacés ici
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [rapportToDeleteId, setRapportToDeleteId] = useState(null);
  const [finalTableColumns, setFinalTableColumns] = useState([]);

  // Le hook useCallback doit être placé au niveau supérieur du composant, pas dans le rendu
  const onRapportUpdated = useCallback(async () => {
    return await refreshData();
  }, [refreshData]);

  const openDeleteDialog = useCallback(
    (id) => {
      setRapportToDeleteId(id);
      setDeleteDialogOpen(true);
    },
    [setRapportToDeleteId, setDeleteDialogOpen]
  ); // Les setters d'état sont stables

  const handleConfirmDelete = useCallback(async () => {
    if (!rapportToDeleteId) return;
    try {
      await axios.delete(
        `/api/rapports/${rapportToDeleteId}`
      );
      toast.success("Supprimé", {
        description: "Le rapport a été supprimé avec succès.",
      });
      await refreshData(); // refreshData est une dépendance
    } catch (error) {
      console.error("Erreur lors de la suppression du rapport :", error);
      toast.error("Erreur", {
        description:
          getApiErrorMessage(error) ||
          "Impossible de supprimer le rapport.",
      });
    } finally {
      setDeleteDialogOpen(false);
      setRapportToDeleteId(null);
    }
  }, [
    rapportToDeleteId,
    refreshData,
    setDeleteDialogOpen,
    setRapportToDeleteId,
  ]); // Inclure toutes les dépendances

  useEffect(() => {
    const actionColumnIndex = initialTableColumns.findIndex(
      (col) => col.key === "actions"
    );

    if (actionColumnIndex !== -1) {
      const originalRender = initialTableColumns[actionColumnIndex].render;

      const newColumns = initialTableColumns.map((col, index) => {
        if (index === actionColumnIndex) {
          return {
            ...col,
            width: col.width || "md:w-[10%]",
            render: (value, row, context) => (
              <div className="flex items-center gap-1">
                {originalRender && originalRender(value, row, context)}
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={(e) => {
                    e.stopPropagation();
                    openDeleteDialog(row._id); // Utilise la version mémoïsée de openDeleteDialog
                  }}
                  className="text-red-500 hover:text-red-700"
                  title="Supprimer le rapport"
                >
                  <Trash2 className="!h-6 !w-6" />
                </Button>
              </div>
            ),
          };
        }
        return col;
      });
      setFinalTableColumns(newColumns);
    } else {
      console.warn(
        "Colonne 'actions' non trouvée dans initialTableColumns. Le bouton Supprimer ne sera pas ajouté."
      );
      setFinalTableColumns(initialTableColumns);
    }
  }, [initialTableColumns, openDeleteDialog]); // Dépend de initialTableColumns (stable) et openDeleteDialog (maintenant stable)

  if (!loaded) {
    return (
      <div className="flex justify-center items-center min-h-[80vh]">
        <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const scanContextValue = {
    scanResults,
    setScanResults,
  };

  // Trouver le rapport courant à éditer
  const rapportPourDialogue = currentEditedRapportId
    ? rapports.find((r) => r._id === currentEditedRapportId)
    : null;

  // Fournir une fonction pour ouvrir le dialog depuis ActionCell
  const onEditRapport = (rapportId) => {
    setCurrentEditedRapportId(rapportId);
    setIsRapportEditDialogOpen(true);
  };

  // Valeur du contexte RapportsContext
  const rapportsContextValue = {
    refreshData,
    rapports,
    isRapportEditDialogOpen,
    setIsRapportEditDialogOpen,
    currentEditedRapportId,
    setCurrentEditedRapportId,
    onEditRapport,
  };

  return (
    <RapportsContext.Provider value={rapportsContextValue}>
      <ScanContext.Provider value={scanContextValue}>
        <InfoBanner
          fileErrors={fileErrors}
          fileSuccesses={fileSuccesses}
          setFileErrors={setFileErrors}
          setFileSuccesses={setFileSuccesses}
        />

        <SelectionProvider data={rapports}>
          <RapportsEnAttenteContent
            rapports={rapports}
            filterConfig={filterConfig}
            filterOptions={filterOptions}
            isLoading={isLoading}
            tableColumns={finalTableColumns}
            filters={filters}
            searchQuery={searchQuery}
            sortConfig={sortConfig}
            pagination={pagination}
            onFiltersChange={onFiltersChange}
            onSearchQueryChange={onSearchQueryChange}
            onSortChange={onSortChange}
            onPageChange={onPageChange}
            onPageSizeChange={onPageSizeChange}
            quickDialogOpen={quickDialogOpen}
            setQuickDialogOpen={setQuickDialogOpen}
            quickStatus={quickStatus}
            setQuickStatus={setQuickStatus}
            quickLoading={quickLoading}
            setQuickLoading={setQuickLoading}
            refreshData={onRapportUpdated} // Utiliser la fonction mémoïsée ici
            handleScan={handleScan}
            scanning={scanning}
            syncingReserves={syncingReserves}
            handleSyncReserves={handleSyncReserves}
            scanDialogOpen={scanDialogOpen}
            setScanDialogOpen={setScanDialogOpen}
            scanResults={scanResults}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            selectedFiles={selectedFiles}
            allSelected={allSelected}
            expandedAdherents={expandedAdherents}
            setExpandedAdherents={setExpandedAdherents}
            handleSave={handleSave}
            toggleSelectFile={toggleSelectFile}
            toggleSelectAll={toggleSelectAll}
            toggleSelectByAdherent={toggleSelectByAdherent}
            setRapports={setRapports}
            fileErrors={fileErrors}
            fileSuccesses={fileSuccesses}
            setFileErrors={setFileErrors}
            setFileSuccesses={setFileSuccesses}
            isRapportEditDialogOpen={isRapportEditDialogOpen}
            setIsRapportEditDialogOpen={setIsRapportEditDialogOpen}
            currentEditedRapportId={currentEditedRapportId}
            setCurrentEditedRapportId={setCurrentEditedRapportId}
            rapportPourDialogue={rapportPourDialogue}
          />
        </SelectionProvider>

        <ScanDialog
          open={scanDialogOpen}
          onOpenChange={setScanDialogOpen}
          scanResults={scanResults}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          selectedFiles={selectedFiles}
          allSelected={allSelected}
          expandedAdherents={expandedAdherents}
          scanning={scanning}
          onSave={handleSave}
          onScan={handleScan}
          toggleSelectFile={toggleSelectFile}
          toggleSelectAll={toggleSelectAll}
          toggleSelectByAdherent={toggleSelectByAdherent}
          setExpandedAdherents={setExpandedAdherents}
        />

        <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Êtes-vous sûr ?</AlertDialogTitle>
              <AlertDialogDescription>
                Cette action est irréversible et supprimera définitivement le
                rapport et tous ses fichiers associés.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setRapportToDeleteId(null)}>
                Annuler
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={handleConfirmDelete}
                className="bg-red-600 hover:bg-red-700"
              >
                Supprimer
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </ScanContext.Provider>
    </RapportsContext.Provider>
  );
};
