import { readApiErrorMessage } from "@/utils/api-error";
import axios from "axios";
import { saveAs } from "file-saver";

const RAPPORTS_DOWNLOAD_URL = "/api/rapports/download";
const RAPPORTS_MERGED_DOWNLOAD_URL = "/api/rapports/download-merged";

const RESERVES_BASE_URL = "/api/reserves";

function authHeaders() {
  try {
    const token = String(localStorage.getItem("_auth") || "").trim();
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

export async function fetchReservesPage({
  view = "visites",
  page = 1,
  limit = 20,
  search = "",
  sortConfig = {},
  filters = {},
} = {}) {
  const response = await axios.post(
    `${RESERVES_BASE_URL}/query`,
    {
      view,
      page,
      limit,
      search,
      sort: sortConfig?.key || undefined,
      sortDirection: sortConfig?.direction || undefined,
      filters,
    },
    { headers: authHeaders() },
  );

  return response.data;
}

export async function fetchReservesFacets() {
  const response = await axios.get(`${RESERVES_BASE_URL}/facets`, {
    headers: authHeaders(),
  });

  return response.data?.facets || {};
}

export async function fetchReservesSummary({ filters = {}, search = "" } = {}) {
  const response = await axios.post(
    `${RESERVES_BASE_URL}/summary`,
    { filters, search },
    { headers: authHeaders() },
  );

  return {
    global: response.data?.global || {},
    parResidence: response.data?.parResidence || [],
  };
}

export async function fetchAppareilReserves({ numInstallation = null, filters = {} } = {}) {
  const response = await axios.post(
    `${RESERVES_BASE_URL}/appareil`,
    { numInstallation: numInstallation ?? null, filters },
    { headers: authHeaders() },
  );

  return {
    visits: Array.isArray(response.data?.visits) ? response.data.visits : [],
    total: Number(response.data?.total) || 0,
    truncated: response.data?.truncated === true,
  };
}

export async function fetchReservePreview(rapportId) {
  const response = await axios.get(`${RESERVES_BASE_URL}/preview`, {
    params: { rapportId },
    headers: authHeaders(),
  });

  return response.data;
}

export async function associateReserve(payload) {
  const response = await axios.post(`${RESERVES_BASE_URL}/associate`, payload, {
    headers: authHeaders(),
  });

  return response.data;
}

export async function syncPendingReserves({ rapportIds, limit, force } = {}) {
  const response = await axios.post(
    `${RESERVES_BASE_URL}/sync-pending`,
    {
      ...(Array.isArray(rapportIds) && rapportIds.length > 0 ? { rapportIds } : {}),
      ...(limit ? { limit } : {}),
      ...(force ? { force: true } : {}),
    },
    { headers: authHeaders() },
  );

  return response.data;
}

export async function downloadRapportFiles({
  rapportIds,
  extensions = ["xlsx", "pdf"],
  filename = "reserves.zip",
} = {}) {
  const uniqueIds = [...new Set((rapportIds || []).filter(Boolean))];

  const response = await axios.post(
    RAPPORTS_DOWNLOAD_URL,
    { ids: uniqueIds, extensions },
    { responseType: "blob", headers: authHeaders() },
  );

  saveAs(new Blob([response.data], { type: "application/zip" }), filename);
  return uniqueIds.length;
}

export async function downloadMergedRapportFiles({
  rapportIds,
  filename = "reserves-fusionnees.xlsx",
} = {}) {
  const uniqueIds = [...new Set((rapportIds || []).filter(Boolean))];

  try {
    const response = await axios.post(
      RAPPORTS_MERGED_DOWNLOAD_URL,
      { ids: uniqueIds },
      { responseType: "blob", headers: authHeaders() },
    );

    saveAs(
      new Blob([response.data], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
      filename,
    );

    return {
      merged: Number(response.headers?.["x-merged-count"]) || 0,
      skipped: Number(response.headers?.["x-skipped-count"]) || 0,
    };
  } catch (error) {
    throw new Error(await readDownloadErrorMessage(error, "La fusion des classeurs a échoué."));
  }
}

async function readDownloadErrorMessage(error, fallback) {
  const data = error?.response?.data;

  if (typeof Blob !== "undefined" && data instanceof Blob) {
    try {
      const parsed = JSON.parse(await data.text());
      return readApiErrorMessage(parsed) || fallback;
    } catch {
      return fallback;
    }
  }

  return readApiErrorMessage(data) || fallback;
}
