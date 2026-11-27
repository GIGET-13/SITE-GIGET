import { useSelection } from "@/context/datatable/selection-context"; // useSelection est toujours nécessaire
import { useDatatable } from "@/hooks/use-datatable.jsx";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { X, SortAsc, SortDesc, Filter, RotateCcw, Search } from "lucide-react";
import { DateFilter } from "./filters/date-filter";
import { MultiSelectFilterSimple } from "./filters/multi-select-filter-simple";
import { SearchTermFilter } from "./filters/search-term-filter";
import { SelectFilter } from "./filters/select-filter";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useEffect, useMemo, useState } from "react"; //

// L'ancien composant "Datatable" qui enveloppait "InnerDatatable" n'est plus nécessaire.
// "InnerDatatable" devient le composant exporté "Datatable".
export const Datatable = ({
  title = "",
  columns = [],
  data = [], // 'data' est la liste complète des lignes possibles pour ce datatable
  filterConfig: propFilterConfig = {}, // Renommer pour clarté, c'est la config de filtre passée en prop
  initialFiltersVisible = false, // Nouvelle prop pour contrôler la visibilité initiale des filtres
  showFilters = true, // Nouvelle prop pour contrôler l'affichage des filtres
  defaultPageSize = 10,
  pageSizeOptions = [10, 25, 50, 100],
  customSearchPlaceholder = "Rechercher dans tous les champs...",
  actions,
  serverSide = false,
  externalFilterOptions = {},
  filters: controlledFilters = {},
  onFiltersChange,
  searchQuery: controlledSearchQuery = "",
  onSearchQueryChange,
  sortConfig: controlledSortConfig = { key: null, direction: null },
  onSortChange,
  pagination,
  onPageChange,
  onPageSizeChange,
  loading = false,
  loadingSkeleton = false,
  minTableWidth = null,
}) => {
  const generatedFilterConfig = useMemo(() => {
    return columns.reduce((acc, col) => {
      if (col.filter) {
        acc[col.key] = col.filter;
      }
      return acc;
    }, {});
  }, [columns]);

  const finalFilterConfig = useMemo(() => {
    return { ...generatedFilterConfig, ...propFilterConfig };
  }, [generatedFilterConfig, propFilterConfig]);

  const {
    filteredData, // Données après application des filtres et de la recherche globale
    searchQuery,
    setSearchQuery,
    sortConfig,
    requestSort,
    filters,
    setFilters,
    resetFilters,
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalPages,
    currentChunk, // Données paginées à afficher
    highlightText,
    getUniqueValues,
    hasActiveFilters,
    toggleFilterPopover,
    filterOpen,
    filterLoading,
  } = useDatatable(data, defaultPageSize, finalFilterConfig); // Passer finalFilterConfig au hook

  // Utilise le contexte de sélection fourni par le parent
  // 'selectedRows' et 'allRows' (du contexte) sont utilisés par SelectionRenderer/SelectionHeaderRenderer
  const selectionContext = useSelection();

  // Sécurisation de l'accès au contexte de sélection.
  // Si selectionContext est undefined, selectedRows sera un tableau vide.
  const selectedRows = selectionContext ? selectionContext.selectedRows : [];
  const [serverFiltersVisible, setServerFiltersVisible] = useState(
    initialFiltersVisible
  );
  const [serverFilterOpen, setServerFilterOpen] = useState({});
  const [serverFilterLoading, setServerFilterLoading] = useState({});

  const serverHasActiveFilters =
    Object.entries(controlledFilters || {}).some(([, value]) => {
      if (value === undefined || value === null) return false;
      if (typeof value === "string") return value.trim() !== "";
      if (Array.isArray(value)) return value.length > 0;
      return true;
    }) || Boolean(controlledSearchQuery);

  const effectiveFilters = serverSide
    ? { _visible: serverFiltersVisible, ...(controlledFilters || {}) }
    : filters;
  const effectiveSearchQuery = serverSide ? controlledSearchQuery : searchQuery;
  const effectiveSortConfig = serverSide ? controlledSortConfig : sortConfig;
  const effectiveFilterOpen = serverSide ? serverFilterOpen : filterOpen;
  const effectiveFilterLoading = serverSide ? serverFilterLoading : filterLoading;
  const effectiveHasActiveFilters = serverSide
    ? serverHasActiveFilters
    : hasActiveFilters;
  const effectiveFilteredData = serverSide ? data : filteredData;
  const effectiveCurrentChunk = serverSide ? data : currentChunk;
  const effectiveCurrentPage = serverSide
    ? pagination?.currentPage || 1
    : currentPage;
  const effectivePageSize = serverSide
    ? pagination?.pageSize || defaultPageSize
    : pageSize;
  const effectiveTotalPages = serverSide
    ? pagination?.totalPages || 1
    : totalPages;
  const effectiveTotalItems = serverSide
    ? pagination?.totalItems ?? data.length
    : filteredData.length;
  const effectiveLoading = Boolean(loading);

  const getServerUniqueValues = (key, config) => {
    const providedOptions = externalFilterOptions?.[key];
    if (Array.isArray(providedOptions)) {
      return [...providedOptions];
    }

    if (config?.extractValue && typeof config.extractValue === "function") {
      const extractedValues = data.reduce((acc, row) => {
        const value = config.extractValue(row);
        if (Array.isArray(value)) {
          acc.push(...value);
        } else if (value !== null && value !== undefined && value !== "") {
          acc.push(value);
        }
        return acc;
      }, []);

      return [...new Set(extractedValues)];
    }

    return [...new Set(data.map((item) => item?.[key]).filter(Boolean))];
  };

  const toggleServerFilterPopover = (key) => {
    if (!serverFilterOpen[key]) {
      setServerFilterLoading((prev) => ({ ...prev, [key]: true }));

      setTimeout(() => {
        setServerFilterLoading((prev) => ({ ...prev, [key]: false }));
      }, 300);
    }

    setServerFilterOpen((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleFiltersUpdate = (updater) => {
    if (!serverSide) {
      setFilters(updater);
      return;
    }

    const currentValue = controlledFilters || {};
    const nextValue =
      typeof updater === "function" ? updater(currentValue) : updater || {};
    onFiltersChange?.(nextValue);
  };

  const resetAllFilters = () => {
    if (!serverSide) {
      resetFilters();
      return;
    }

    onFiltersChange?.({});
    onSearchQueryChange?.("");
  };

  const handleRequestSort = (key) => {
    if (!serverSide) {
      requestSort(key);
      return;
    }

    let direction = "asc";
    if (effectiveSortConfig?.key === key && effectiveSortConfig?.direction === "asc") {
      direction = "desc";
    }

    onSortChange?.({ key, direction });
  };

  const handleSearchChange = (value) => {
    if (!serverSide) {
      setSearchQuery(value);
      return;
    }

    onSearchQueryChange?.(value);
  };

  const handleCurrentPageChange = (value) => {
    if (!serverSide) {
      setCurrentPage(value);
      return;
    }

    onPageChange?.(value);
  };

  const handlePageSizeValueChange = (value) => {
    if (!serverSide) {
      setPageSize(Number(value));
      return;
    }

    onPageSizeChange?.(Number(value));
  };

  useEffect(() => {
    // Effet pour définir la visibilité initiale des filtres si demandé et si des filtres existent
    // S'exécute une fois après le montage si les conditions sont remplies.
    if (serverSide) {
      if (initialFiltersVisible) {
        setServerFiltersVisible(true);
      }
      return;
    }

    if (initialFiltersVisible && Object.keys(finalFilterConfig).length > 0) {
      setFilters((prev) => {
        // Vérifie si déjà visible pour éviter un re-render inutile si useDatatable l'a déjà fait.
        if (prev._visible) return prev;
        return { ...prev, _visible: true };
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFiltersVisible, finalFilterConfig]); // setFilters n'est pas listé pour que l'effet s'exécute comme "componentDidMount" pour cette logique.

  useEffect(() => {
    if (serverSide) {
      return;
    }

    Object.entries(finalFilterConfig).forEach(([key, config]) => {
      // Utiliser finalFilterConfig ici
      if (config.type === "multiSelect") {
        getUniqueValues(key);
      }
    });
  }, [serverSide, finalFilterConfig, getUniqueValues]);

  return (
    <Card>
      {title && (
        <CardHeader className="bg-blue-600 text-white py-4 px-6 text-center rounded-t-md -mt-6">
          <CardTitle className="text-xl font-bold uppercase tracking-wide">
            {title}
          </CardTitle>
        </CardHeader>
      )}
      <CardContent>
        <div className="space-y-2 -mt-4">
          {actions && (
            <div className="flex justify-end items-center">
              {actions(selectedRows)}
              {/* Passe les selectedRows du contexte aux actions */}
            </div>
          )}

          {/* Filtres */}
          {showFilters && (
            <Card className="overflow-hidden border-2 p-2">
              <CardHeader
                className="p-1 flex flex-row items-center justify-between cursor-pointer"
                onClick={() =>
                  serverSide
                    ? setServerFiltersVisible((prev) => !prev)
                    : setFilters((prev) => ({ ...prev, _visible: !prev._visible }))
                }
              >
                <div className="flex items-center space-x-1">
                  <Filter className="h-4 w-4" />
                  <h3 className="font-medium text-sm">Filtres</h3>
                </div>
                <div className="flex items-center">
                  {effectiveHasActiveFilters && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        resetAllFilters();
                      }}
                      className="h-6 px-2 text-sm text-muted-foreground hover:text-foreground mr-1"
                    >
                      <RotateCcw className="h-4 w-4 mr-1" />
                      Réinitialiser
                    </Button>
                  )}
                  {effectiveFilters._visible ? (
                    <X className="h-4 w-4" />
                  ) : (
                    <Filter className="h-4 w-4" />
                  )}
                </div>
              </CardHeader>
              {effectiveFilters._visible && (
                <CardContent className="p-1">
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1">
                    {Object.entries(finalFilterConfig).map(([key, config]) => {
                      // Assurez-vous que finalFilterConfig est utilisé ici
                      if (config.type === "date") {
                        return (
                          <div key={key} className="space-y-1">
                            <label
                              htmlFor={`${key}-filter`}
                              className="text-sm font-medium"
                            >
                              {config.label}
                            </label>
                            <DateFilter
                              value={effectiveFilters[key] || ""}
                              onChange={(val) =>
                                handleFiltersUpdate((prev) => ({
                                  ...prev,
                                  [key]: val,
                                }))
                              }
                            />
                          </div>
                        );
                      }
                      if (config.type === "search") {
                        return (
                          <div key={key} className="space-y-1">
                            <label
                              htmlFor={`${key}-filter`}
                              className="text-sm font-medium"
                            >
                              {config.label}
                            </label>
                            <SearchTermFilter
                              value={effectiveFilters[key] || ""}
                              onChange={(val) =>
                                handleFiltersUpdate((prev) => ({
                                  ...prev,
                                  [key]: val,
                                }))
                              }
                              placeholder={config.placeholder}
                            />
                          </div>
                        );
                      }
                      if (config.type === "multiSelect") {
                        // Récupérer les options et afficher des logs détaillés
                        let uniqueOptions;

                        // Si extractValue est défini, utiliser cette fonction pour extraire les valeurs
                        if (serverSide) {
                          uniqueOptions = getServerUniqueValues(key, config).sort(
                            (a, b) => {
                              const strA = String(a).toLowerCase();
                              const strB = String(b).toLowerCase();
                              return strA.localeCompare(strB, "fr", {
                                sensitivity: "base",
                              });
                            }
                          );
                        } else if (
                          config.extractValue &&
                          typeof config.extractValue === "function"
                        ) {
                          // Extraire toutes les valeurs en utilisant extractValue
                          const allValues = data.reduce((acc, row) => {
                            const extractedValues = config.extractValue(row);
                            if (Array.isArray(extractedValues)) {
                              acc.push(...extractedValues);
                            } else if (
                              extractedValues !== null &&
                              extractedValues !== undefined
                            ) {
                              acc.push(extractedValues);
                            }
                            return acc;
                          }, []);

                          // Déduplication et tri alphabétique
                          uniqueOptions = [...new Set(allValues)]
                            .filter(
                              (value) =>
                                value !== null &&
                                value !== undefined &&
                                value !== ""
                            )
                            .sort((a, b) => {
                              const strA = String(a).toLowerCase();
                              const strB = String(b).toLowerCase();
                              return strA.localeCompare(strB, 'fr', { sensitivity: 'base' });
                            });
                        } else {
                          // Comportement par défaut - utiliser getUniqueValues du hook
                          // S'assurer que getUniqueValues retourne des données triées
                          uniqueOptions = getUniqueValues(key).sort((a, b) => {
                            const strA = String(a).toLowerCase();
                            const strB = String(b).toLowerCase();
                            return strA.localeCompare(strB, 'fr', { sensitivity: 'base' });
                          });
                        }

                        return (
                          <div key={key} className="space-y-1">
                            <label
                              htmlFor={`${key}-filter`}
                              className="text-sm font-medium"
                            >
                              {config.label}
                            </label>
                            <MultiSelectFilterSimple
                              options={uniqueOptions}
                              selectedOptions={effectiveFilters[key] || []}
                              placeholder={`${config.placeholder || "Sélectionner..."
                                } (${uniqueOptions.length})`}
                              icon={config.icon}
                              filterOpen={effectiveFilterOpen[key]}
                              filterLoading={effectiveFilterLoading[key]}
                              onToggle={() =>
                                serverSide
                                  ? toggleServerFilterPopover(key)
                                  : toggleFilterPopover(key)
                              }
                              onSelectOption={(option) => {
                                if ((effectiveFilters[key] || []).includes(option)) {
                                  handleFiltersUpdate((prev) => ({
                                    ...prev,
                                    [key]: (prev[key] || []).filter(
                                      (v) => v !== option
                                    ),
                                  }));
                                } else {
                                  handleFiltersUpdate((prev) => ({
                                    ...prev,
                                    [key]: [...(prev[key] || []), option],
                                  }));
                                }
                              }}
                              onClear={() =>
                                handleFiltersUpdate((prev) => ({
                                  ...prev,
                                  [key]: [],
                                }))
                              }
                            />
                          </div>
                        );
                      }
                      if (config.type === "select") {
                        return (
                          <div key={key} className="space-y-1">
                            <label
                              htmlFor={`${key}-filter`}
                              className="text-sm font-medium"
                            >
                              {config.label}
                            </label>
                            <SelectFilter
                              options={config.options}
                              selected={effectiveFilters[key] ?? ""}
                              placeholder={config.placeholder}
                              icon={config.icon}
                              filterOpen={effectiveFilterOpen[key]}
                              filterLoading={effectiveFilterLoading[key]}
                              onToggle={() =>
                                serverSide
                                  ? toggleServerFilterPopover(key)
                                  : toggleFilterPopover(key)
                              }
                              onSelect={(value) => {
                                handleFiltersUpdate((prev) => ({
                                  ...prev,
                                  [key]: value,
                                }));
                              }}
                              onClear={() =>
                                handleFiltersUpdate((prev) => ({
                                  ...prev,
                                  [key]: "",
                                }))
                              }
                            />
                          </div>
                        );
                      }
                      return null;
                    })}
                  </div>
                </CardContent>
              )}
            </Card>
          )}

          {/* Barre de recherche */}
          <div className="relative">
            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground">
              <Search className="h-4 w-4" />
            </span>
            <Input
              placeholder={customSearchPlaceholder}
              value={effectiveSearchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="pl-8 pr-8 h-10 text-sm"
            />
            {effectiveSearchQuery && (
              <button
                className="absolute right-2 top-1/2 -translate-y-1/2"
                onClick={() => handleSearchChange("")}
              >
                <X className="h-4 w-4 text-muted-foreground" />
              </button>
            )}
          </div>

          {/* Tableau */}
          <div className="rounded-md border max-w-full overflow-auto">
            <div className="overflow-x-auto">
              <Table
                className={cn("w-full table-auto", !minTableWidth && "md:table-fixed")}
                style={minTableWidth ? { minWidth: minTableWidth } : undefined}
                aria-busy={effectiveLoading || undefined}
              >
                <TableHeader>
                  <TableRow>
                    {columns.map((col) => (
                      <TableHead
                        key={col.key}
                        className={`relative cursor-pointer whitespace-nowrap text-sm ${col.width || ""
                          }`} // Appliquer col.width comme classe
                        onClick={() => col.sortable && handleRequestSort(col.key)}
                      >
                        <div className="flex justify-between items-center">
                          {/* Le rendu du header de colonne (ex: SelectionHeaderRenderer) se fait ici si col.header est un composant */}
                          <span>
                            {typeof col.header === "function"
                              ? col.header({
                                filteredRowIds: effectiveFilteredData.map(
                                  (r) => r._id
                                ),
                              }) // Passer filteredRowIds
                              : col.header}
                          </span>
                          {col.sortable &&
                            effectiveSortConfig.key === col.key &&
                            (effectiveSortConfig.direction === "asc" ? (
                              <SortAsc className="h-5 w-5" />
                            ) : (
                              <SortDesc className="h-5 w-5" />
                            ))}
                        </div>
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {effectiveLoading && loadingSkeleton ? (
                    Array.from({ length: 8 }, (_, rowIndex) => (
                      <TableRow
                        key={`skeleton-row-${rowIndex}`}
                        aria-hidden="true"
                        className="hover:bg-transparent"
                      >
                        {columns.map((col) => (
                          <TableCell
                            key={col.key}
                            className={cn("py-2 px-2", col.width)}
                          >
                            <Skeleton className="h-4 w-full" />
                          </TableCell>
                        ))}
                      </TableRow>
                    ))
                  ) : effectiveLoading ? (
                    <TableRow>
                      <TableCell
                        colSpan={columns.length}
                        className="text-center py-8 text-sm"
                      >
                        <div className="flex items-center justify-center gap-3 text-muted-foreground">
                          <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                          Chargement des données...
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : effectiveCurrentChunk.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={columns.length}
                        className="text-center py-4 text-sm"
                      >
                        Aucun résultat trouvé
                      </TableCell>
                    </TableRow>
                  ) : (
                    effectiveCurrentChunk.map((item) => (
                      <TableRow key={item._id} className="hover:bg-muted/50">
                        {columns.map((col) => (
                          <TableCell
                            key={col.key}
                            className={cn(
                              "py-1 px-2 text-sm",
                              col.wrap
                                ? "whitespace-normal break-words"
                                : "overflow-hidden text-ellipsis whitespace-nowrap",
                              col.cellClassName,
                              col.width,
                            )}
                          >
                            {col.render
                              ? col.render(item[col.key], item, effectiveSearchQuery)
                              : highlightText(item[col.key], effectiveSearchQuery)}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))
                  )}
                </TableBody>

              </Table>
            </div>
          </div>

          {/* Pagination */}
          <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-4 mt-4">
            <div className="justify-self-start text-sm text-muted-foreground">
              {effectiveTotalItems} éléments trouvés
            </div>
            <div className="justify-self-center">
              <div className="flex items-center gap-1">
                <Button
                  onClick={() => handleCurrentPageChange(1)}
                  disabled={effectiveCurrentPage === 1}
                  variant="outline"
                  size="sm"
                  className="h-9 w-9 p-0"
                >
                  «
                </Button>
                <Button
                  onClick={() =>
                    handleCurrentPageChange(Math.max(effectiveCurrentPage - 1, 1))
                  }
                  disabled={effectiveCurrentPage === 1}
                  variant="outline"
                  size="sm"
                  className="h-9 w-9 p-0"
                >
                  ‹
                </Button>
                {Array.from({ length: Math.min(effectiveTotalPages, 5) }, (_, i) => {
                  let pageNum;
                  if (effectiveTotalPages <= 5) pageNum = i + 1;
                  else if (effectiveCurrentPage <= 3) pageNum = i + 1;
                  else if (effectiveCurrentPage >= effectiveTotalPages - 2)
                    pageNum = effectiveTotalPages - 4 + i;
                  else pageNum = effectiveCurrentPage - 2 + i;
                  const isActive = effectiveCurrentPage === pageNum;
                  return (
                    <Button
                      key={i}
                      onClick={() => handleCurrentPageChange(pageNum)}
                      className={`h-9 w-9 p-0 text-sm font-medium ${isActive
                        ? "bg-blue-500 text-white hover:bg-blue-600 hover:text-white dark:bg-blue-600"
                        : ""
                        }`}
                      variant="outline"
                      size="sm"
                    >
                      {pageNum}
                    </Button>
                  );
                })}
                <Button
                  onClick={() =>
                    handleCurrentPageChange(
                      Math.min(effectiveCurrentPage + 1, effectiveTotalPages)
                    )
                  }
                  disabled={
                    effectiveCurrentPage === effectiveTotalPages ||
                    effectiveTotalPages === 0
                  }
                  variant="outline"
                  size="sm"
                  className="h-9 w-9 p-0"
                >
                  ›
                </Button>
                <Button
                  onClick={() => handleCurrentPageChange(effectiveTotalPages)}
                  disabled={
                    effectiveCurrentPage === effectiveTotalPages ||
                    effectiveTotalPages === 0
                  }
                  variant="outline"
                  size="sm"
                  className="h-9 w-9 p-0"
                >
                  »
                </Button>
              </div>
            </div>
            <div className="justify-self-end">
              <Select
                value={String(effectivePageSize)}
                onValueChange={handlePageSizeValueChange}
              >
                <SelectTrigger className="w-36 h-9 text-sm">
                  <SelectValue placeholder="Éléments par page" />
                </SelectTrigger>
                <SelectContent>
                  {pageSizeOptions.map((option) => (
                    <SelectItem key={option} value={String(option)}>
                      {option} par page
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
