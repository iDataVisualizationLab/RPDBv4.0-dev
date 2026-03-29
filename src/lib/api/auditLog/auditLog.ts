import { API_BASE, authFetch } from "@/lib/api";

// ============================================================
// Types
// ============================================================

export interface AuditLogEntry {
  intId:            number;
  dtmCreatedAt:     string;
  strModule:        string;
  strEntityType:    string;
  intEntityId:      number | null;
  strEntityId:      string | null;
  intEntityId1:     number | null;
  intEntityId2:     number | null;
  strSubEntityKey:  string | null;
  chrAction:        "C" | "U" | "D" | "X";
  strFieldName:     string | null;
  strDisplayText:   string | null;
  strOldValue:      string | null;
  strNewValue:      string | null;
  uidTxId:          string;
  strCreatedBy:     string | null;
}

export interface AuditLogFilters {
  strModule?:       string;
  strEntityType?:   string;
  intEntityId?:     number;
  strEntityId?:     string;
  strSubEntityKey?: string;
  chrAction?:       "C" | "U" | "D" | "X";
  strFieldName?:    string;
  strDisplayText?:  string;
  strCreatedBy?:    string;
  dtmFrom?:         string;
  dtmTo?:           string;
}

export interface AuditLogParams extends AuditLogFilters {
  page?:         number;
  pageSize?:     number;
  includeCount?: boolean;
}

// Flat response (original endpoint)
export interface AuditLogResponse {
  data:        AuditLogEntry[];
  page:        number;
  pageSize:    number;
  totalRows:   number | null;
  totalPages:  number | null;
}

// Grouped response — one row per transaction
export interface TxSummary {
  uidTxId:         string;
  dtmCreatedAt:    string;
  strModule:       string;
  strEntityType:   string;
  intEntityId:     number | null;
  strEntityId:     string | null;
  intEntityId1:    number | null;
  strSubEntityKey: string | null;
  strActions:      string;
  strDisplayText:  string | null;
  strCreatedBy:    string | null;
  intChangeCount:  number;
}

export interface TxSummaryResponse {
  data:        TxSummary[];
  page:        number;
  pageSize:    number;
  totalRows:   number | null;
  totalPages:  number | null;
}

// Detail rows for one transaction
export interface TxDetail {
  intId:           number;
  strModule:       string;
  strEntityType:   string;
  intEntityId:     number | null;
  strEntityId:     string | null;
  strSubEntityKey: string | null;
  chrAction:       string;
  strFieldName:    string | null;
  strDisplayText:  string | null;
  strOldValue:     string | null;
  strNewValue:     string | null;
}

// ============================================================
// Build query string — omits null/undefined/empty values
// ============================================================

function buildQuery(params: Record<string, unknown>): string {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      q.set(key, String(value));
    }
  }
  return q.toString();
}

// ============================================================
// Raw fetch helper — returns the full JSON without stripping
// ============================================================

async function fetchJson<T>(url: string): Promise<T> {
  const res = await authFetch(url);
  const json = await res.json();

  if (!res.ok) {
    throw new Error(json?.detail || "Request failed");
  }
  if (json?.status === "error") {
    throw new Error(json?.msg || "Server error");
  }

  // Return the full object — caller decides what to extract
  return json as T;
}

// ============================================================
// Flat paged audit log (original)
// ============================================================

export async function getAuditLog(
  resourceId: number,
  params: AuditLogParams = {}
): Promise<AuditLogResponse> {
  const { page = 1, pageSize = 20, includeCount = true, ...filters } = params;

  const query = buildQuery({
    ...filters, page, pageSize, includeCount, resource_id: resourceId,
  });

  return fetchJson<AuditLogResponse>(`${API_BASE}/audit-logs?${query}`);
}

export async function getAuditLogNextPage(
  resourceId: number,
  filters: AuditLogFilters,
  page: number,
  pageSize: number = 20
): Promise<AuditLogResponse> {
  return getAuditLog(resourceId, { ...filters, page, pageSize, includeCount: false });
}

// ============================================================
// Grouped by uidTxId — one row per transaction
// ============================================================

export async function getAuditLogGrouped(
  resourceId: number,
  filters: AuditLogFilters = {},
  page: number = 1,
  pageSize: number = 20,
  includeCount: boolean = true,
): Promise<TxSummaryResponse> {
  const query = buildQuery({
    ...filters, page, pageSize, includeCount, resource_id: resourceId,
  });

  return fetchJson<TxSummaryResponse>(`${API_BASE}/audit-logs/grouped?${query}`);
}

// ============================================================
// Detail for one transaction
// ============================================================

export async function getAuditLogTxDetail(
  resourceId: number,
  txId: string,
): Promise<TxDetail[]> {
  const json = await fetchJson<{ data: TxDetail[] }>(
    `${API_BASE}/audit-logs/grouped/${txId}?resource_id=${resourceId}`
  );
  return json.data ?? [];
}