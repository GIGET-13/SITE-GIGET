import axios from 'axios';

export const RAPPORTS_BASE_URL = '/api/rapports';
const LEGACY_INCOMPATIBLE_STATUSES = new Set([400, 404]);
const API_SUPPORT_STORAGE_KEY = 'giget.rapports.apiSupport';

/**
 * Repli legacy (T-88) : certains backends encore actifs n'exposent pas l'API
 * paginée. Le repli s'active en production uniquement (`import.meta.env.DEV`
 * le désactive en développement), quand l'appel paginé répond 400/404 ou
 * renvoie une charge non paginée. Chaque activation est tracée par
 * `reportLegacyFallback` — le repli ne doit pas rester silencieux.
 */
const ENABLE_LEGACY_FALLBACK = !import.meta.env.DEV;

function readStoredApiSupport() {
    if (typeof window === 'undefined') {
        return {};
    }

    try {
        const raw = window.sessionStorage.getItem(API_SUPPORT_STORAGE_KEY);
        if (!raw) {
            return {};
        }

        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
        return {};
    }
}

function persistApiSupport(nextSupport) {
    if (typeof window === 'undefined') {
        return;
    }

    try {
        window.sessionStorage.setItem(
            API_SUPPORT_STORAGE_KEY,
            JSON.stringify(nextSupport)
        );
    } catch {
        // Ignore les erreurs de persistance navigateur.
    }
}

const apiSupport = {
    paginatedStatus: undefined,
    facets: undefined,
    filteredDownload: undefined,
    ...(ENABLE_LEGACY_FALLBACK ? readStoredApiSupport() : {}),
};

function updateApiSupport(key, value) {
    apiSupport[key] = value;
    persistApiSupport(apiSupport);
}

function isLegacyIncompatibleError(error) {
    const status = Number(error?.response?.status);
    return LEGACY_INCOMPATIBLE_STATUSES.has(status);
}

/**
 * Instrumentation du repli legacy : un événement console par activation, de
 * forme stable et filtrable (`[rapports-legacy-fallback] feature=… reason=…`),
 * sans aucune donnée utilisateur. Permet de savoir quand, en production, le
 * repli est réellement utilisé — et par quoi il a été déclenché.
 */
function reportLegacyFallback(feature, reason) {
    console.warn(
        `[rapports-legacy-fallback] feature=${feature} reason=${reason} — repli sur l’API historique (un GET /status par statut).`
    );
}

/** Déclencheur d'un repli, en clair : 400, 404 ou réponse non paginée. */
function describeLegacyTrigger(error) {
    if (error?.message === 'LEGACY_STATUS_ROUTE') {
        return 'response-not-paginated';
    }

    return `http-${Number(error?.response?.status)}`;
}

function cleanFilters(filters = {}) {
    return Object.fromEntries(
        Object.entries(filters).filter(([, value]) => {
            if (value === undefined || value === null) {
                return false;
            }

            if (typeof value === 'string') {
                return value.trim() !== '';
            }

            if (Array.isArray(value)) {
                return value.length > 0;
            }

            return true;
        })
    );
}

function normalizeStatuses(statuses = []) {
    return Array.isArray(statuses)
        ? statuses.map((value) => Number(value)).filter(Number.isInteger)
        : [];
}

function parseDate(value) {
    if (!value) return null;
    const raw = String(value).trim();

    if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) {
        const [day, month, year] = raw.split('/').map(Number);
        return new Date(year, month - 1, day);
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
        const [year, month, day] = raw.split('-').map(Number);
        return new Date(year, month - 1, day);
    }

    const parsed = new Date(raw);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function compareValues(left, right, direction = 'asc', key = '') {
    if (key === 'date') {
        const leftDate = parseDate(left);
        const rightDate = parseDate(right);

        if (leftDate && rightDate) {
            return direction === 'asc'
                ? leftDate.getTime() - rightDate.getTime()
                : rightDate.getTime() - leftDate.getTime();
        }
    }

    const leftValue = left ?? '';
    const rightValue = right ?? '';
    const comparison = String(leftValue).localeCompare(String(rightValue), 'fr', {
        sensitivity: 'base',
    });

    return direction === 'asc' ? comparison : -comparison;
}

function matchesSearch(item, search) {
    const words = String(search || "")
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean);
    if (words.length === 0) {
        return true;
    }

    return words.every((word) =>
        Object.values(item).some((value) => {
            if (value && typeof value === "object" && !Array.isArray(value)) {
                return Object.values(value).some((nestedValue) =>
                    String(nestedValue).toLowerCase().includes(word),
                );
            }

            if (Array.isArray(value)) {
                return value.some((entry) =>
                    String(entry).toLowerCase().includes(word),
                );
            }

            return String(value).toLowerCase().includes(word);
        }),
    );
}

function matchesFilters(item, filters = {}) {
    const cleanedFilters = cleanFilters(filters);

    return Object.entries(cleanedFilters).every(([key, value]) => {
        if (key === 'date') {
            return String(item?.date || '') === String(value);
        }

        if (Array.isArray(value)) {
            if (key === 'extensions') {
                return (
                    Array.isArray(item?.extensions) &&
                    item.extensions.some((extension) => value.includes(extension))
                );
            }

            const itemValue = item?.[key];
            if (Array.isArray(itemValue)) {
                return itemValue.some((entry) => value.includes(entry));
            }

            return value.includes(itemValue);
        }

        return String(item?.[key] || '')
            .toLowerCase()
            .includes(String(value).toLowerCase());
    });
}

function sortRapports(rows = [], sortConfig = { key: 'date', direction: 'desc' }) {
    if (!sortConfig?.key) {
        return [...rows];
    }

    return [...rows].sort((left, right) =>
        compareValues(left?.[sortConfig.key], right?.[sortConfig.key], sortConfig.direction, sortConfig.key)
    );
}

function paginateRows(rows = [], page = 1, limit = 10) {
    const safeLimit = Math.max(1, Number(limit) || 10);
    const total = rows.length;
    const totalPages = Math.max(1, Math.ceil(total / safeLimit));
    const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);
    const offset = (safePage - 1) * safeLimit;

    return {
        data: rows.slice(offset, offset + safeLimit),
        total,
        page: safePage,
        limit: safeLimit,
        totalPages,
    };
}

function buildFacets(rows = []) {
    const facets = {
        date: new Set(),
        from: new Set(),
        to: new Set(),
        category: new Set(),
        residency: new Set(),
        localisation: new Set(),
        extensions: new Set(),
    };

    rows.forEach((row) => {
        if (row?.date) facets.date.add(row.date);
        if (row?.from) facets.from.add(row.from);
        if (row?.to) facets.to.add(row.to);
        if (row?.category) facets.category.add(row.category);
        if (row?.residency) facets.residency.add(row.residency);
        if (row?.localisation) facets.localisation.add(row.localisation);
        if (Array.isArray(row?.extensions)) {
            row.extensions.forEach((extension) => {
                if (extension) {
                    facets.extensions.add(extension);
                }
            });
        }
    });

    return Object.fromEntries(
        Object.entries(facets).map(([key, set]) => [
            key,
            [...set].sort((left, right) =>
                String(left).localeCompare(String(right), 'fr', { sensitivity: 'base' })
            ),
        ])
    );
}

async function fetchLegacyRapports({ statuses = [], userId } = {}) {
    const cleanedStatuses = normalizeStatuses(statuses);
    const fallbackStatuses = cleanedStatuses.length > 0 ? cleanedStatuses : [0];

    const responses = await Promise.all(
        fallbackStatuses.map((status) =>
            axios.get(`${RAPPORTS_BASE_URL}/status`, {
                params: {
                    status,
                    ...(userId ? { userId } : {}),
                },
            })
        )
    );

    const merged = responses.flatMap((response) =>
        Array.isArray(response?.data) ? response.data : []
    );

    const deduped = new Map();
    merged.forEach((rapport) => {
        if (rapport?._id) {
            deduped.set(rapport._id, rapport);
        }
    });

    return [...deduped.values()];
}

function buildLegacyPageResult(rows = [], options = {}) {
    const {
        filters,
        search,
        page = 1,
        limit = 10,
        sortConfig = { key: 'date', direction: 'desc' },
    } = options;

    const filteredRows = rows
        .filter((item) => matchesFilters(item, filters))
        .filter((item) => matchesSearch(item, search));

    const sortedRows = sortRapports(filteredRows, sortConfig);
    return paginateRows(sortedRows, page, limit);
}

export function buildRapportsQueryParams({
    statuses = [],
    userId,
    page,
    limit,
    search,
    sortConfig,
    filters,
} = {}) {
    const params = {};
    const cleanedStatuses = normalizeStatuses(statuses);

    if (cleanedStatuses.length === 1) {
        params.status = cleanedStatuses[0];
    } else if (cleanedStatuses.length > 1) {
        params.statuses = cleanedStatuses.join(',');
    }

    if (userId) {
        params.userId = userId;
    }

    if (page !== undefined) {
        params.page = page;
    }

    if (limit !== undefined) {
        params.limit = limit;
    }

    if (search && String(search).trim()) {
        params.search = String(search).trim();
    }

    if (sortConfig?.key) {
        params.sort = sortConfig.key;
        params.sortDirection = sortConfig.direction === 'asc' ? 'asc' : 'desc';
    }

    const cleanedFilters = cleanFilters(filters);
    if (Object.keys(cleanedFilters).length > 0) {
        params.filters = JSON.stringify(cleanedFilters);
    }

    return params;
}

export async function fetchRapportsPage(options = {}) {
    const params = buildRapportsQueryParams(options);
    let fallbackReason = 'cached-legacy-only';

    if (apiSupport.paginatedStatus !== false) {
        try {
            const response = await axios.get(`${RAPPORTS_BASE_URL}/status`, {
                params,
            });
            const payload = response.data;

            if (payload && typeof payload === 'object' && Array.isArray(payload.data)) {
                updateApiSupport('paginatedStatus', true);
                return payload;
            }

            throw new Error('LEGACY_STATUS_ROUTE');
        } catch (error) {
            if (!isLegacyIncompatibleError(error) && error?.message !== 'LEGACY_STATUS_ROUTE') {
                throw error;
            }

            fallbackReason = describeLegacyTrigger(error);
            updateApiSupport('paginatedStatus', false);
        }
    }

    if (!ENABLE_LEGACY_FALLBACK) {
        throw new Error(
            'L’API paginée des rapports est indisponible sur le backend actif.'
        );
    }

    reportLegacyFallback('rapports-page', fallbackReason);
    const legacyRows = await fetchLegacyRapports({
        statuses: options.statuses,
        userId: options.userId,
    });

    return buildLegacyPageResult(legacyRows, options);
}

export async function fetchRapportsFacets({ statuses = [], userId } = {}) {
    const params = buildRapportsQueryParams({ statuses, userId });
    let fallbackReason = 'cached-legacy-only';

    if (apiSupport.facets !== false) {
        try {
            const response = await axios.get(`${RAPPORTS_BASE_URL}/status/facets`, {
                params,
            });
            updateApiSupport('facets', true);
            return response.data;
        } catch (error) {
            if (!isLegacyIncompatibleError(error)) {
                throw error;
            }

            fallbackReason = describeLegacyTrigger(error);
            updateApiSupport('facets', false);
        }
    }

    if (!ENABLE_LEGACY_FALLBACK) {
        throw new Error(
            'L’API de facettes des rapports est indisponible sur le backend actif.'
        );
    }

    reportLegacyFallback('rapports-facets', fallbackReason);
    const legacyRows = await fetchLegacyRapports({ statuses, userId });
    return buildFacets(legacyRows);
}

export async function downloadRapportsByFilters({
    statuses = [],
    userId,
    filters = {},
    extensions,
}) {
    const cleanedFilters = cleanFilters(filters);
    let fallbackReason = 'cached-legacy-only';

    if (apiSupport.filteredDownload !== false) {
        try {
            const response = await axios.post(
                `${RAPPORTS_BASE_URL}/download`,
                {
                    statuses,
                    userId,
                    filters: cleanedFilters,
                    extensions,
                },
                { responseType: 'blob' }
            );
            updateApiSupport('filteredDownload', true);
            return response;
        } catch (error) {
            if (!isLegacyIncompatibleError(error)) {
                throw error;
            }

            fallbackReason = describeLegacyTrigger(error);
            updateApiSupport('filteredDownload', false);
        }
    }

    if (!ENABLE_LEGACY_FALLBACK) {
        throw new Error(
            'L’API de téléchargement filtré des rapports est indisponible sur le backend actif.'
        );
    }

    reportLegacyFallback('rapports-download', fallbackReason);
    const legacyRows = await fetchLegacyRapports({ statuses, userId });
    const filteredRows = legacyRows.filter((item) => matchesFilters(item, cleanedFilters));
    const ids = filteredRows.map((item) => item?._id).filter(Boolean);

    return axios.post(
        `${RAPPORTS_BASE_URL}/download`,
        { ids, extensions },
        { responseType: 'blob' }
    );
}
