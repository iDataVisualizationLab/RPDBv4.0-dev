import { API_BASE, handleResponse, authFetch } from "@/lib/api";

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
  dtmFrom?:         string;   // ISO date e.g. "2025-01-01"
  dtmTo?:           string;
}

export interface AuditLogParams extends AuditLogFilters {
  page?:         number;
  pageSize?:     number;
  includeCount?: boolean;
}

export interface AuditLogResponse {
  data:        AuditLogEntry[];
  page:        number;
  pageSize:    number;
  totalRows:   number | null;   // null when includeCount=false
  totalPages:  number | null;
}

// ============================================================
// Build query string — omits null/undefined values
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
// Get paged audit log
// ============================================================

export async function getAuditLog(
  resourceId: number,
  params: AuditLogParams = {}
): Promise<AuditLogResponse> {
  const {
    page         = 1,
    pageSize     = 20,
    includeCount = true,
    ...filters
  } = params;

  const query = buildQuery({
    ...filters,
    page,
    pageSize,
    includeCount,
    resource_id: resourceId,
  });

  const res = await authFetch(`${API_BASE}/audit-logs?${query}`);
  return handleResponse(res);
}

// ============================================================
// Convenience: fetch next page only (no count re-query)
// ============================================================

export async function getAuditLogNextPage(
  resourceId: number,
  filters: AuditLogFilters,
  page: number,
  pageSize: number = 20
): Promise<AuditLogResponse> {
  return getAuditLog(resourceId, {
    ...filters,
    page,
    pageSize,
    includeCount: false,   // reuse cached totalRows in UI
  });
}