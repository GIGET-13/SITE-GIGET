import { useState, useEffect, useCallback, useRef } from "react";
import { saveAs } from "file-saver";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { DateFilter } from "../filters/date-filter";
import { MultiSelectFilterSimple } from "../filters/multi-select-filter-simple";
import {
  downloadRapportsByFilters,
  fetchRapportsPage,
} from "@/pages/rapports/shared/rapports-api";

export const AdvancedDownloadButton = ({
  columns,
  data,
  filterOptions = {},
  statuses = [],
  userId,
}) => {
  const [filters, setFilters] = useState(() => {
    const initial = {};
    columns.forEach((col) => {
      if (col.filter) {
        initial[col.key] = col.filter.type === "multiSelect" ? [] : "";
      }
    });
    return initial;
  });

  const [downloadCount, setDownloadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState({});
  const [filterLoading, setFilterLoading] = useState({});
  const [optionsCache, setOptionsCache] = useState({});
  const [searchValues, setSearchValues] = useState({});
  const hasFetchedOptions = useRef(false);

  // Fonction optimisée pour récupérer les valeurs uniques
  const getUniqueValues = useCallback(
    (key) => {
      if (Array.isArray(filterOptions?.[key])) {
        return [...filterOptions[key]];
      }

      if (!data || data.length === 0) return [];

      // Extraire toutes les valeurs pour cette clé
      let values = [];
      data.forEach((item) => {
        if (item[key] !== undefined && item[key] !== null) {
          // Si c'est un tableau, on l'aplatit
          if (Array.isArray(item[key])) {
            values = [...values, ...item[key]];
          } else {
            values.push(item[key]);
          }
        }
      });

      // Filtrer les valeurs nulles et dédoublonner
      const uniqueValues = Array.from(new Set(values.filter(Boolean))).sort();

      return uniqueValues;
    },
    [data, filterOptions]
  );

  // Réinitialiser l'état de chargement quand le dialog s'ouvre
  useEffect(() => {
    if (open) {
      hasFetchedOptions.current = false;
    }
  }, [open]);

  // Précharger toutes les options dès que le dialog est ouvert
  useEffect(() => {
    // Ne charger les options qu'une seule fois par ouverture du dialog
    if (!open || hasFetchedOptions.current) return;

    hasFetchedOptions.current = true;

    const initialOptions = {};
    const loadingState = {};

    columns.forEach((col) => {
      if (col.filter && col.filter.type === "multiSelect") {
        loadingState[col.key] = true;
        initialOptions[col.key] = [];
      }
    });

    setFilterLoading(loadingState);
    setOptionsCache({}); // Réinitialiser le cache des options

    // Chargement immédiat mais asynchrone
    setTimeout(() => {
      const allOptions = {};

      columns.forEach((col) => {
        if (col.filter && col.filter.type === "multiSelect") {
          const uniqueValues = getUniqueValues(col.key);
          allOptions[col.key] = uniqueValues;
        }
      });

      // Mettre à jour le cache d'options
      setOptionsCache(allOptions);

      // Marquer tous les filtres comme chargés
      const updatedLoadingState = {};
      Object.keys(loadingState).forEach((key) => {
        updatedLoadingState[key] = false;
      });

      setFilterLoading(updatedLoadingState);
    }, 100);
  }, [columns, getUniqueValues, open]);

  const toggleFilterPopover = (key) => {
    setFilterOpen((prev) => {
      const newState = { ...prev };
      // Fermer tous les autres popover
      Object.keys(newState).forEach((k) => {
        if (k !== key) newState[k] = false;
      });
      // Inverser l'état de celui-ci
      newState[key] = !prev[key];
      return newState;
    });
  };

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleSearchChange = (key, value) => {
    setSearchValues((prev) => ({ ...prev, [key]: value }));
  };

  // Calcule le nombre de rapports correspondant aux filtres actuels
  useEffect(() => {
    let cancelled = false;

    async function calculateFilteredCount() {
      if (!open) return;

      try {
        const result = await fetchRapportsPage({
          statuses,
          userId,
          page: 1,
          limit: 1,
          filters,
        });

        if (!cancelled) {
          setDownloadCount(Number(result?.total) || 0);
        }
      } catch (error) {
        if (!cancelled) {
          console.error("Erreur lors du calcul du nombre de rapports :", error);
          setDownloadCount(0);
        }
      }
    }

    calculateFilteredCount();

    return () => {
      cancelled = true;
    };
  }, [filters, open, statuses, userId]);

  const handleConfirm = async () => {
    try {
      const response = await downloadRapportsByFilters({
        statuses,
        userId,
        filters,
      });
      const blob = new Blob([response.data], { type: "application/zip" });
      saveAs(blob, "rapports_avances.zip");
      setOpen(false);
    } catch (err) {
      console.error(err);
      alert("Erreur lors du téléchargement");
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">Téléchargement avancé</Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Filtres avancés</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {columns
            .filter((col) => col.filter)
            .map((col) => {
              const { key, filter: config } = col;

              const options = optionsCache[key] || [];
              const optionCount = options.length;

              if (config.type === "date") {
                return (
                  <div key={key} className="space-y-1">
                    <label className="text-sm font-medium">
                      {config.label}
                    </label>
                    <DateFilter
                      value={filters[key] || ""}
                      onChange={(val) => handleFilterChange(key, val)}
                    />
                  </div>
                );
              }
              if (config.type === "multiSelect") {
                return (
                  <div key={key} className="space-y-1">
                    <label className="text-sm font-medium">
                      {config.label}
                    </label>
                    <MultiSelectFilterSimple
                      options={options}
                      selectedOptions={filters[key] || []}
                      placeholder={`${config.placeholder || "Sélectionner..."
                        } (${optionCount})`}
                      filterOpen={filterOpen[key] || false}
                      filterLoading={filterLoading[key] || false}
                      onToggle={() => toggleFilterPopover(key)}
                      onSelectOption={(option) => {
                        const current = filters[key] || [];
                        handleFilterChange(
                          key,
                          current.includes(option)
                            ? current.filter((v) => v !== option)
                            : [...current, option]
                        );
                      }}
                      onClear={() => handleFilterChange(key, [])}
                      onSearchChange={(value) => handleSearchChange(key, value)}
                      searchValue={searchValues[key] || ""}
                    />
                  </div>
                );
              }
              return null;
            })}
        </div>
        <DialogFooter>
          <div className="mb-4 text-sm text-gray-600 flex-1">
            Vous allez télécharger {downloadCount} rapport
            {downloadCount !== 1 && "s"}.
          </div>
          <Button onClick={handleConfirm}>Télécharger</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
