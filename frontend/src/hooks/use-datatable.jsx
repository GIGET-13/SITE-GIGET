import { useState, useEffect } from "react";
import { parseDate, compareDates } from "@/utils/dates";

export const useDatatable = (
  initialData,
  defaultPageSize = 10,
  filterConfig = {},
) => {
  const [data, setData] = useState([]);
  const [filteredData, setFilteredData] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortConfig, setSortConfig] = useState({ key: null, direction: null });
  const [filters, setFilters] = useState({ _visible: false });
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const [filterOpen, setFilterOpen] = useState({});
  const [filterLoading, setFilterLoading] = useState({});

  useEffect(() => {
    setData(initialData);
    setFilteredData(initialData);
  }, [initialData]);

  useEffect(() => {
    let filtered = [...data];

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter((item) =>
        Object.values(item).some((value) => {
          // Gérer les objets (comme from: { username: "..." })
          if (value && typeof value === "object" && !Array.isArray(value)) {
            return Object.values(value).some((nestedVal) =>
              String(nestedVal).toLowerCase().includes(query),
            );
          }
          // Gérer les tableaux
          if (Array.isArray(value)) {
            return value.some((arrVal) => {
              if (arrVal && typeof arrVal === "object") {
                return Object.values(arrVal).some((nestedVal) =>
                  String(nestedVal).toLowerCase().includes(query),
                );
              }
              return String(arrVal).toLowerCase().includes(query);
            });
          }
          return String(value).toLowerCase().includes(query);
        }),
      );
    }

    // Application des filtres (sauf _visible)
    Object.entries(filters).forEach(([key, value]) => {
      if (key === "_visible") return;

      // Ne pas appliquer les filtres vides
      if (
        value === undefined ||
        value === null ||
        value === "" ||
        (Array.isArray(value) && value.length === 0)
      ) {
        return;
      }

      // Récupérer la config du filtre pour ce champ
      const config = filterConfig[key] || {};

      filtered = filtered.filter((item) => {
        // Utiliser extractValue si disponible pour obtenir la valeur à comparer
        let itemValue;
        if (config.extractValue && typeof config.extractValue === "function") {
          itemValue = config.extractValue(item);
        } else {
          itemValue = item[key];
        }

        // Si l'item n'a pas cette propriété, il ne correspond pas au filtre
        if (itemValue === undefined || itemValue === null) return false;

        // Filtrage pour les valeurs multiples (multiSelect)
        if (Array.isArray(value)) {
          // Cas spécial pour les extensions
          if (key === "extensions") {
            return (
              Array.isArray(item.extensions) &&
              item.extensions.some((ext) => value.includes(ext))
            );
          }

          // Si la propriété de l'item est un tableau
          if (Array.isArray(itemValue)) {
            return itemValue.some((val) => value.includes(val));
          }

          // Si la propriété de l'item est une valeur simple
          return value.includes(itemValue);
        }

        // Filtrage pour les dates
        if (key === "date" && value) {
          // Convertir les deux en chaînes pour comparaison
          return String(itemValue) === String(value);
        }

        // Filtrage pour les chaînes de caractères (recherche partielle)
        if (typeof value === "string") {
          return String(itemValue).toLowerCase().includes(value.toLowerCase());
        }

        // Filtrage par égalité pour les autres types
        return itemValue === value;
      });
    });

    if (sortConfig.key) {
      filtered.sort((a, b) => {
        const aVal = a[sortConfig.key];
        const bVal = b[sortConfig.key];

        // Détection automatique des dates pour le tri
        if (
          sortConfig.key === "date" ||
          (typeof aVal === "string" &&
            typeof bVal === "string" &&
            (parseDate(aVal) !== null || parseDate(bVal) !== null))
        ) {
          return compareDates(aVal, bVal, sortConfig.direction);
        }

        // Tri standard pour les autres types
        if (aVal < bVal) {
          return sortConfig.direction === "asc" ? -1 : 1;
        }
        if (aVal > bVal) {
          return sortConfig.direction === "asc" ? 1 : -1;
        }
        return 0;
      });
    }

    setFilteredData(filtered);
    setCurrentPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, searchQuery, filters, sortConfig]);

  const totalPages = Math.ceil(filteredData.length / pageSize);
  const currentChunk = filteredData.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  const requestSort = (key) => {
    let direction = "asc";
    if (sortConfig.key === key && sortConfig.direction === "asc") {
      direction = "desc";
    }
    setSortConfig({ key, direction });
  };

  const getUniqueValues = (key) => {
    let values = [];

    if (key === "extensions") {
      values = [...new Set(data.flatMap((item) => item.extensions || []))];
    } else {
      values = [
        ...new Set(
          data
            .map((item) => {
              const val = item[key];
              // Convertir null/undefined en chaîne vide pour éviter les erreurs
              return val === null || val === undefined ? "" : String(val);
            })
            .filter((val) => val !== ""),
        ),
      ];
    }

    return values;
  };

  const resetFilters = () => {
    setFilters({ _visible: filters._visible });
    setSearchQuery("");
  };

  const highlightText = (text, query) => {
    if (!query || !text) return text;
    try {
      const parts = String(text).split(new RegExp(`(${query})`, "gi"));
      return parts.map((part, i) =>
        part.toLowerCase() === query.toLowerCase() ? (
          <span key={i} className="bg-yellow-200">
            {part}
          </span>
        ) : (
          part
        ),
      );
    } catch {
      return text;
    }
  };

  const toggleFilterPopover = (key) => {
    if (!filterOpen[key]) {
      setFilterLoading((prev) => ({ ...prev, [key]: true }));

      // Réduire le délai à 300ms
      setTimeout(() => {
        setFilterLoading((prev) => ({ ...prev, [key]: false }));
      }, 300);
    }

    setFilterOpen((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const hasActiveFilters =
    Object.entries(filters).some(([key, value]) => {
      if (key === "_visible") return false;
      return (
        value &&
        ((typeof value === "string" && value !== "") ||
          (Array.isArray(value) && value.length > 0))
      );
    }) || searchQuery !== "";

  return {
    data,
    filteredData,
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
    currentChunk,
    highlightText,
    getUniqueValues,
    hasActiveFilters,
    toggleFilterPopover,
    filterOpen,
    filterLoading,
  };
};
