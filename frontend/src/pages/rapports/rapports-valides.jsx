import React, { useState, useEffect } from "react";
import axios from "axios";
import { Datatable } from "@/components/datatable/datatable";
import { RapportsPdfRenderer } from "@/components/datatable/renderers/rapports-pdf-renderer";
import { ExtensionRenderer } from "@/components/datatable/renderers/extension-renderer";
import {
  SelectionRenderer,
  SelectionHeaderRenderer,
} from "@/components/datatable/renderers/selection-renderer";
import { DownloadSelectionButton } from "@/components/datatable/actions/download-selection-button";
import { AdvancedDownloadButton } from "@/components/datatable/actions/advanced-download-button";
import useAuthUser from "react-auth-kit/hooks/useAuthUser";
import { SelectionProvider } from "@/context/datatable/selection-context";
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
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Trash2,
  Settings as SettingsIcon,
  Mail,
  TriangleAlert,
} from "lucide-react";
import { toast } from "@/components/toast";
import { resolveAuthUser } from "@/utils/auth-kit";
import { usePaginatedRapports } from "./shared/use-paginated-rapports";

export function RapportsValides() {
  const auth = resolveAuthUser(useAuthUser());
  const userId = auth?._id;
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
    refreshData,
    onFiltersChange,
    onSearchQueryChange,
    onSortChange,
    onPageChange,
    onPageSizeChange,
  } = usePaginatedRapports({
    statuses: [3, 1],
    userId,
    enabled: Boolean(userId),
    errorTitle: "Erreur de chargement des rapports",
    errorDescription: "Impossible de charger les rapports valides",
  });

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [rapportToDeleteId, setRapportToDeleteId] = useState(null);

  function openDeleteDialog(id) {
    setRapportToDeleteId(id);
    setDeleteDialogOpen(true);
  }

  async function handleConfirmDelete() {
    if (!rapportToDeleteId) return;
    try {
      await axios.delete(
        `/api/rapports/${rapportToDeleteId}`
      );
      toast.success("Rapport supprimé avec succès");
      setRapports((prev) => prev.filter((r) => r._id !== rapportToDeleteId));
      await refreshData();
    } catch (error) {
      console.error("Erreur de suppression :", error);
      toast.error("Impossible de supprimer le rapport");
    } finally {
      setDeleteDialogOpen(false);
      setRapportToDeleteId(null);
    }
  }

  function StatusPopover({ rapport }) {
    const [open, setOpen] = useState(false);
    const [status, setStatus] = useState((rapport.status || "3").toString());
    const [errors, setErrors] = useState(rapport.errors || []);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
      if (status === "7" && errors.length === 0) setErrors([""]);
      if (status !== "7") setErrors([]);
    }, [status]);

    function updateError(i, v) {
      const next = [...errors];
      next[i] = v;
      setErrors(next);
    }
    function addError() {
      setErrors((e) => [...e, ""]);
    }
    function removeError(i) {
      if (errors.length > 1) setErrors((e) => e.filter((_, idx) => idx !== i));
    }

    async function submitStatus() {
      if (submitting) return;
      if (status === "7" && errors.filter((e) => e.trim()).length === 0) {
        return toast.error("Décris au moins une erreur.");
      }
      setSubmitting(true);
      try {
        await axios.post(`/api/rapports/${rapport._id}/status`, {
          status: parseInt(status, 10),
          errors,
        });
        toast.success("Statut mis à jour");
        setOpen(false);
        refreshData();
      } catch (error) {
        console.error("Erreur de mise à jour :", error);
        toast.error("Échec de la mise à jour du statut");
      } finally {
        setSubmitting(false);
      }
    }

    const disableAvecMail = rapport.status === 3;

    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            className="ml-1"
            variant="ghost"
            size="icon"
            title="Changer le statut"
          >
            <SettingsIcon className="!h-6 !w-6" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-72 mr-12">
          <RadioGroup
            value={status}
            onValueChange={setStatus}
            className="space-y-2"
          >
            <div
              className={`flex items-center space-x-2 p-2 rounded ${status === "3"
                ? "bg-blue-50 border border-blue-300"
                : "hover:bg-gray-50"
                }`}
            >
              <RadioGroupItem value="3" id="s-3" disabled={disableAvecMail} />
              <Label
                htmlFor="s-3"
                className={`flex items-center cursor-pointer ${disableAvecMail ? "text-gray-400 cursor-not-allowed" : ""
                  }`}
                onClick={(e) => {
                  if (disableAvecMail) e.preventDefault();
                }}
              >
                <Mail className="text-blue-600" />
                Valide
                <span
                  className={`font-semibold ml-1 text-green-500 ${disableAvecMail ? "text-gray-400" : "text-blue-600"
                    }`}
                >
                  AVEC
                </span>
                mail
              </Label>
            </div>

            <div
              className={`flex items-center space-x-2 p-2 rounded ${status === "7"
                ? "bg-amber-50 border border-amber-300"
                : "hover:bg-gray-50"
                }`}
            >
              <RadioGroupItem value="7" id="s-7" />
              <Label htmlFor="s-7" className="flex items-center cursor-pointer">
                <TriangleAlert className="h-4 w-4 text-amber-600 mr-1" />
                Modifications consultant
              </Label>
            </div>
          </RadioGroup>

          {status === "7" && (
            <div className="mt-2 space-y-2 max-h-40 overflow-auto">
              {errors.map((e, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Input
                    value={e}
                    onChange={(ev) => updateError(i, ev.target.value)}
                    placeholder="Décris l’erreur"
                    className="flex-grow"
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => removeError(i)}
                    className="text-red-500 hover:text-red-700"
                  >
                    <Trash2 size={16} />
                  </Button>
                </div>
              ))}
              <Button
                variant="outline"
                size="sm"
                onClick={addError}
                className="text-green-500 hover:text-green-700"
              >
                + Ajouter une erreur
              </Button>
            </div>
          )}

          <div className="mt-4 flex justify-end">
            <Button
              onClick={submitStatus}
              disabled={submitting}
              className="bg-blue-600 text-white hover:bg-blue-700"
            >
              {submitting ? "..." : "Confirmer"}
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    );
  }

  if (!loaded) {
    return (
      <div className="flex justify-center items-center min-h-[80vh]">
        <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  const columns = [
    {
      key: "selection",
      header: ({ filteredRowIds }) => (
        <SelectionHeaderRenderer filteredRowIds={filteredRowIds} />
      ),
      sortable: false,
      width: "w-[40px] md:w-[3%]",
      render: (v, row) => <SelectionRenderer row={row} />,
    },
    {
      key: "name",
      header: "Nom",
      sortable: true,
      width: "w-[220px] md:w-[25%]",
      render: (v) => <div className="whitespace-normal break-words">{v}</div>,
    },
    {
      key: "date",
      header: "Date",
      sortable: true,
      width: "w-[130px] md:w-[10%]",
      filter: { type: "date", label: "Date" },
    },
    {
      key: "to",
      header: "Adhérent",
      sortable: true,
      width: "w-[100px] md:w-[14%]",
      render: (v) => <div className="whitespace-normal break-words">{v}</div>,
      filter: {
        type: "multiSelect",
        label: "Adhérent",
        placeholder: "Filtrer par adhérent",
      },
    },
    {
      key: "from",
      header: "Consultant",
      sortable: true,
      width: "w-[100px] md:w-[14%]",
      render: (v) => <div className="whitespace-normal break-words">{v}</div>,
      filter: {
        type: "multiSelect",
        label: "Consultant",
        placeholder: "Filtrer par consultant",
      },
    },
    {
      key: "category",
      header: "Catégorie",
      sortable: true,
      width: "w-[150px] md:w-[9%]",
      filter: {
        type: "multiSelect",
        label: "Catégorie",
        placeholder: "Filtrer par catégorie",
      },
    },
    {
      key: "residency",
      header: "Résidence",
      sortable: true,
      width: "w-[200px] md:w-[13%]",
      render: (v) => <div className="whitespace-normal break-words">{v}</div>,
      filter: {
        type: "multiSelect",
        label: "Résidence",
        placeholder: "Filtrer par résidence",
      },
    },
    {
      key: "localisation",
      header: "Localisation",
      sortable: true,
      width: "w-[200px] md:w-[13%]",
      render: (v) => <div className="whitespace-normal break-words">{v}</div>,
      filter: {
        type: "multiSelect",
        label: "Localisation",
        placeholder: "Filtrer par localisation",
      },
    },
    {
      key: "extensions",
      header: "Extensions",
      sortable: true,
      width: "w-[90px] md:w-[8%]",
      render: (exts) => (
        <div className="flex flex-wrap gap-1">
          {exts?.map((ext, i) => (
            <ExtensionRenderer key={i} ext={ext} />
          ))}
        </div>
      ),
      filter: {
        type: "multiSelect",
        label: "Extensions",
        placeholder: "Filtrer par extension",
        extractValue: (row) => row.extensions || [],
      },
    },
    {
      key: "actions",
      header: "Actions",
      sortable: false,
      width: "min-w-[100px] w-auto md:w-[10%]",
      render: (_, row) => (
        <div className="flex items-center gap-2">
          <RapportsPdfRenderer id={row._id} />

          {auth?.role === "Administrateur" && (
            <>
              <StatusPopover rapport={row} />
              <Button
                variant="ghost"
                size="icon"
                onClick={() => openDeleteDialog(row._id)}
                className="text-red-500 hover:text-red-700"
                title="Supprimer le rapport"
              >
                <Trash2 className="!h-6 !w-6" />
              </Button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <SelectionProvider data={rapports}>
        <Datatable
          title="Rapports Valides"
          columns={columns}
          data={rapports}
          initialFiltersVisible={false}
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
          actions={(sel) => (
            <div className="flex justify-end gap-2 flex-wrap">
              <AdvancedDownloadButton
                columns={columns}
                data={rapports}
                filterOptions={filterOptions}
                statuses={[3, 1]}
                userId={userId}
              />
              <DownloadSelectionButton ids={sel} />
            </div>
          )}
        />
      </SelectionProvider>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Êtes-vous sûr ?</AlertDialogTitle>
            <AlertDialogDescription>
              Cette action est irréversible et supprimera définitivement le
              rapport.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setRapportToDeleteId(null)}>
              Annuler
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
