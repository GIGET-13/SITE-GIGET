import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from '@/components/toast';
import { getApiErrorMessage } from '@/utils/api-error';
import { fetchRapportsFacets, fetchRapportsPage } from './rapports-api';

export function usePaginatedRapports({
    statuses = [],
    userId,
    enabled = true,
    initialPageSize = 10,
    initialSort = { key: 'date', direction: 'desc' },
    errorTitle = 'Erreur de chargement',
    errorDescription = 'Impossible de charger les rapports',
} = {}) {
    const statusesKey = useMemo(
        () => (Array.isArray(statuses) ? statuses.join(',') : ''),
        [statuses]
    );
    const stableStatuses = useMemo(
        () => (statusesKey ? statusesKey.split(',').map((value) => Number(value)).filter(Number.isInteger) : []),
        [statusesKey]
    );

    const [loaded, setLoaded] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [rapports, setRapports] = useState([]);
    const [filterOptions, setFilterOptions] = useState({
        date: [],
        from: [],
        to: [],
        category: [],
        residency: [],
        localisation: [],
        extensions: [],
    });
    const [filters, setFilters] = useState({});
    const [searchQuery, setSearchQuery] = useState('');
    const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
    const [sortConfig, setSortConfig] = useState(initialSort);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(initialPageSize);
    const [totalPages, setTotalPages] = useState(1);
    const [totalItems, setTotalItems] = useState(0);

    useEffect(() => {
        const timer = window.setTimeout(() => {
            setDebouncedSearchQuery(searchQuery);
        }, 300);

        return () => window.clearTimeout(timer);
    }, [searchQuery]);

    const loadRapports = useCallback(async () => {
        if (!enabled) {
            return;
        }

        setIsLoading(true);
        try {
            const result = await fetchRapportsPage({
                statuses: stableStatuses,
                userId,
                page: currentPage,
                limit: pageSize,
                search: debouncedSearchQuery,
                sortConfig,
                filters,
            });

            const nextData = Array.isArray(result?.data) ? result.data : [];
            const nextPage = Number(result?.page) || 1;
            const nextTotalPages = Number(result?.totalPages) || 1;
            const nextTotalItems = Number(result?.total) || 0;

            setRapports(nextData);
            setTotalPages(nextTotalPages);
            setTotalItems(nextTotalItems);

            if (nextPage !== currentPage) {
                setCurrentPage(nextPage);
            }
        } catch (error) {
            console.error('Erreur de chargement des rapports :', error);
            toast.error(errorTitle, {
                description:
                    getApiErrorMessage(error) || errorDescription,
            });
            setRapports([]);
            setTotalPages(1);
            setTotalItems(0);
        } finally {
            setLoaded(true);
            setIsLoading(false);
        }
    }, [
        currentPage,
        debouncedSearchQuery,
        enabled,
        errorDescription,
        errorTitle,
        filters,
        pageSize,
        sortConfig,
        stableStatuses,
        userId,
    ]);

    useEffect(() => {
        if (!enabled) {
            return;
        }

        loadRapports();
    }, [loadRapports, enabled]);

    useEffect(() => {
        let cancelled = false;

        async function loadFacets() {
            if (!enabled) {
                return;
            }

            try {
                const nextFacets = await fetchRapportsFacets({
                    statuses: stableStatuses,
                    userId,
                });
                if (cancelled) {
                    return;
                }

                setFilterOptions((prev) => ({
                    ...prev,
                    ...nextFacets,
                }));
            } catch (error) {
                if (!cancelled) {
                    console.error('Erreur de chargement des facettes :', error);
                }
            }
        }

        loadFacets();

        return () => {
            cancelled = true;
        };
    }, [enabled, stableStatuses, statusesKey, userId]);

    const handleFiltersChange = useCallback((nextFilters) => {
        setFilters(nextFilters || {});
        setCurrentPage(1);
    }, []);

    const handleSearchQueryChange = useCallback((value) => {
        setSearchQuery(value || '');
        setCurrentPage(1);
    }, []);

    const handleSortChange = useCallback((nextSortConfig) => {
        setSortConfig(nextSortConfig || initialSort);
        setCurrentPage(1);
    }, [initialSort]);

    const handlePageChange = useCallback((nextPage) => {
        setCurrentPage(Math.max(1, Number(nextPage) || 1));
    }, []);

    const handlePageSizeChange = useCallback((nextPageSize) => {
        setPageSize(Math.max(1, Number(nextPageSize) || initialPageSize));
        setCurrentPage(1);
    }, [initialPageSize]);

    return {
        loaded,
        isLoading,
        rapports,
        filterOptions,
        filters,
        searchQuery,
        sortConfig,
        pagination: {
            currentPage,
            pageSize,
            totalPages,
            totalItems,
        },
        setRapports,
        setCurrentPage,
        refreshData: loadRapports,
        onFiltersChange: handleFiltersChange,
        onSearchQueryChange: handleSearchQueryChange,
        onSortChange: handleSortChange,
        onPageChange: handlePageChange,
        onPageSizeChange: handlePageSizeChange,
    };
}
