import { toast } from "@/components/toast";
import { getApiErrorMessage } from "@/utils/api-error";
import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchReservesFacets, fetchReservesPage, fetchReservesSummary } from "./reserves-api";

const EMPTY_FILTERS = {};

/**
 * Chargement paginé des réserves du lecteur (prestataire ou adhérent) :
 * filtres serveur, recherche debouncée, tri, facettes et indicateurs.
 *
 * Calqué sur `use-paginated-rapports.js` pour rester cohérent avec le reste
 * de l'application.
 *
 * @param {{viewer: object, view?: "visites"|"lignes", enabled?: boolean, initialPageSize?: number, initialSort?: {key: string, direction: string}}} params
 * @returns {object}
 */
export function usePaginatedReserves({
  viewer,
  view = "visites",
  enabled = true,
  initialPageSize = 20,
  initialSort = { key: "dateVisite", direction: "desc" },
}) {
  const [loaded, setLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [rows, setRows] = useState([]);
  const [facets, setFacets] = useState({});
  const [summary, setSummary] = useState({ global: {}, parResidence: [] });
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sortConfig, setSortConfig] = useState(initialSort);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  const viewerId = viewer?._id;

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchQuery), 300);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const loadRows = useCallback(async () => {
    if (!enabled || !viewerId) {
      return;
    }

    setIsLoading(true);
    try {
      const result = await fetchReservesPage({
        view,
        page: currentPage,
        limit: pageSize,
        search: debouncedSearch,
        sortConfig,
        filters,
      });

      setRows(Array.isArray(result?.data) ? result.data : []);
      setTotalPages(Number(result?.totalPages) || 1);
      setTotalItems(Number(result?.total) || 0);

      if (Number(result?.page) && Number(result.page) !== currentPage) {
        setCurrentPage(Number(result.page));
      }
    } catch (error) {
      console.error("Erreur de chargement des réserves :", error);
      toast.error("Erreur de chargement des réserves", {
        description: getApiErrorMessage(error) || "Impossible de récupérer les réserves.",
      });
      setRows([]);
      setTotalPages(1);
      setTotalItems(0);
    } finally {
      setLoaded(true);
      setIsLoading(false);
    }
  }, [currentPage, debouncedSearch, enabled, filters, pageSize, sortConfig, view, viewerId]);

  const loadSummary = useCallback(async () => {
    if (!enabled || !viewerId) {
      return;
    }

    try {
      const nextSummary = await fetchReservesSummary({
        filters,
        search: debouncedSearch,
      });
      setSummary(nextSummary);
    } catch (error) {
      console.error("Erreur de chargement des statistiques de réserves :", error);
    }
  }, [debouncedSearch, enabled, filters, viewerId]);

  useEffect(() => {
    loadRows();
  }, [loadRows]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    let cancelled = false;

    async function loadFacets() {
      if (!enabled || !viewerId) {
        return;
      }

      try {
        const nextFacets = await fetchReservesFacets();
        if (!cancelled) {
          setFacets(nextFacets || {});
        }
      } catch (error) {
        if (!cancelled) {
          console.error("Erreur de chargement des filtres de réserves :", error);
        }
      }
    }

    loadFacets();

    return () => {
      cancelled = true;
    };
  }, [enabled, viewerId]);

  const setFilter = useCallback((key, value) => {
    setFilters((previous) => {
      const next = { ...previous };
      const isEmpty =
        value === undefined ||
        value === null ||
        value === "" ||
        (Array.isArray(value) && value.length === 0);

      if (isEmpty) {
        delete next[key];
      } else {
        next[key] = value;
      }

      return next;
    });
    setCurrentPage(1);
  }, []);

  const resetFilters = useCallback(() => {
    setFilters(EMPTY_FILTERS);
    setSearchQuery("");
    setCurrentPage(1);
  }, []);

  const activeFilterCount = useMemo(
    () =>
      Object.values(filters).filter((value) =>
        Array.isArray(value)
          ? value.length > 0
          : value !== undefined && value !== null && value !== "",
      ).length,
    [filters],
  );

  return {
    loaded,
    isLoading,
    rows,
    facets,
    summary,
    filters,
    activeFilterCount,
    searchQuery,
    sortConfig,
    pagination: { currentPage, pageSize, totalPages, totalItems },
    setFilter,
    resetFilters,
    refresh: async () => {
      await Promise.all([loadRows(), loadSummary()]);
    },
    onFiltersChange: useCallback((nextFilters) => {
      setFilters(nextFilters || EMPTY_FILTERS);
      setCurrentPage(1);
    }, []),
    onSearchQueryChange: useCallback((value) => {
      setSearchQuery(value || "");
      setCurrentPage(1);
    }, []),
    onSortChange: useCallback(
      (nextSortConfig) => {
        setSortConfig(nextSortConfig || initialSort);
        setCurrentPage(1);
      },
      [initialSort],
    ),
    onPageChange: useCallback((nextPage) => {
      setCurrentPage(Math.max(1, Number(nextPage) || 1));
    }, []),
    onPageSizeChange: useCallback(
      (nextPageSize) => {
        setPageSize(Math.max(1, Number(nextPageSize) || initialPageSize));
        setCurrentPage(1);
      },
      [initialPageSize],
    ),
  };
}
