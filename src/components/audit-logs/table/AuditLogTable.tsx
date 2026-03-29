"use client";

import { useState, useEffect, ChangeEvent, KeyboardEvent } from "react";
import { AuditLogFilters } from "@/lib/api/auditLog";
import { API_BASE, authFetch, handleResponse } from "@/lib/api";

// ============================================================
// Types
// ============================================================

interface ActionMeta { label: string; color: string }

interface TxSummary {
  uidTxId:         string;
  dtmCreatedAt:    string;
  strModule:       string;
  strEntityType:   string;
  intEntityId:     number | null;
  strEntityId:     string | null;
  intEntityId1:    number | null;
  strSubEntityKey: string | null;
  strActions:      string;       // e.g. "C, U"
  strDisplayText:  string | null;
  strCreatedBy:    string | null;
  intChangeCount:  number;
}

interface TxDetail {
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

interface RawResponse {
  data?:       unknown;
  totalRows?:  unknown;
  totalPages?: unknown;
}

// ============================================================
// Constants
// ============================================================

const ACTION_LABELS: Record<string, ActionMeta> = {
  C: { label: "CREATE",           color: "#22c55e" },
  U: { label: "UPDATE",           color: "#f59e0b" },
  D: { label: "DELETE",           color: "#ef4444" },
  X: { label: "PERMANENT DELETE", color: "#8b5cf6" },
};

const MODULES: string[]    = ["AUTH", "SECTION", "PMIS", "LOOKUP"];
const ACTIONS: string[]    = ["C", "U", "D", "X"];
const PAGE_SIZES: number[] = [10, 20, 50, 100];

// ============================================================
// Props
// ============================================================

interface AuditLogTableProps {
  resourceId:     number;
  lockedFilters?: AuditLogFilters;
  title?:         string;
}

// ============================================================
// API helpers
// ============================================================

function extractRows<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (raw !== null && typeof raw === "object") {
    const r = raw as RawResponse;
    if (Array.isArray(r.data)) return r.data as T[];
  }
  return [];
}

function extractTotal(raw: unknown, key: "totalRows" | "totalPages"): number {
  if (raw !== null && typeof raw === "object" && !Array.isArray(raw)) {
    const val = (raw as RawResponse)[key];
    if (val !== null && val !== undefined) return Number(val);
  }
  return 0;
}

async function fetchGrouped(
  resourceId: number,
  filters: AuditLogFilters,
  page: number,
  pageSize: number,
  includeCount: boolean,
): Promise<unknown> {
  const q = new URLSearchParams();
  const params: Record<string, unknown> = {
    ...filters, page, pageSize, includeCount, resource_id: resourceId,
  };
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") q.set(k, String(v));
  });
  const res = await authFetch(`${API_BASE}/audit-logs/grouped?${q.toString()}`);
  return handleResponse(res);
}

async function fetchTxDetail(resourceId: number, txId: string): Promise<TxDetail[]> {
  const res = await authFetch(
    `${API_BASE}/audit-logs/grouped/${txId}?resource_id=${resourceId}`
  );
  const raw = await handleResponse(res);
  return extractRows<TxDetail>(raw);
}

// ============================================================
// ActionBadge — handles comma-separated list e.g. "C, U"
// ============================================================

function ActionBadge({ actions }: { actions: string }): JSX.Element {
  const parts = actions.split(",").map((s: string) => s.trim()).filter(Boolean);
  return (
    <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
      {parts.map((a: string) => {
        const meta: ActionMeta = ACTION_LABELS[a] ?? { label: a, color: "#6b7280" };
        return (
          <span key={a} style={{
            display: "inline-block", padding: "2px 6px", borderRadius: 4,
            fontSize: 10, fontWeight: 700, letterSpacing: "0.06em",
            color: meta.color, background: `${meta.color}18`,
            border: `1px solid ${meta.color}40`, fontFamily: "monospace",
          }}>
            {meta.label}
          </span>
        );
      })}
    </div>
  );
}

// ============================================================
// DiffRow — one field change in the detail panel
// ============================================================

function DiffRow({ row }: { row: TxDetail }): JSX.Element {
  const [expanded, setExpanded] = useState<boolean>(false);
  const MAX = 80;

  function trunc(v: string | null): string {
    if (!v) return "—";
    return v.length > MAX && !expanded ? v.slice(0, MAX) + "…" : v;
  }

  const needsExpand =
    (row.strOldValue !== null && row.strOldValue.length > MAX) ||
    (row.strNewValue !== null && row.strNewValue.length > MAX);

  const meta: ActionMeta = ACTION_LABELS[row.chrAction] ?? { label: row.chrAction, color: "#6b7280" };

  return (
    <tr style={{ borderBottom: "1px solid var(--theme-shade)" }}>
      {/* Field name */}
      <td style={{
        padding: "8px 12px", fontSize: 12, fontFamily: "monospace",
        color: "#a78bfa", whiteSpace: "nowrap", verticalAlign: "top",
      }}>
        {row.strFieldName ?? "—"}
      </td>

      {/* Action badge */}
      <td style={{ padding: "8px 12px", verticalAlign: "top", whiteSpace: "nowrap" }}>
        <span style={{
          fontSize: 10, fontWeight: 700, color: meta.color,
          background: `${meta.color}18`, border: `1px solid ${meta.color}40`,
          padding: "1px 5px", borderRadius: 3, fontFamily: "monospace",
        }}>
          {meta.label}
        </span>
      </td>

      {/* Old → New */}
      <td style={{ padding: "8px 12px", fontSize: 12, verticalAlign: "top" }}>
        {row.strOldValue !== null && (
          <div style={{ color: "#ef4444", fontFamily: "monospace" }}>
            <span style={{ opacity: 0.5 }}>{"− "}</span>{trunc(row.strOldValue)}
          </div>
        )}
        {row.strNewValue !== null && (
          <div style={{ color: "#22c55e", fontFamily: "monospace" }}>
            <span style={{ opacity: 0.5 }}>{"+ "}</span>{trunc(row.strNewValue)}
          </div>
        )}
        {needsExpand && (
          <button
            onClick={(): void => setExpanded((p) => !p)}
            style={{
              background: "none", border: "none", color: "var(--theme-foreground)",
              opacity: 0.5, cursor: "pointer", fontSize: 10, padding: 0, marginTop: 2,
            }}
          >
            {expanded ? "show less" : "show more"}
          </button>
        )}
      </td>
    </tr>
  );
}

// ============================================================
// ExpandedDetail — inline panel below a clicked summary row
// ============================================================

function ExpandedDetail({
  txId, resourceId, colSpan,
}: {
  txId: string; resourceId: number; colSpan: number;
}): JSX.Element {
  const [rows,    setRows]    = useState<TxDetail[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error,   setError]   = useState<string | null>(null);

  useEffect((): void => {
    fetchTxDetail(resourceId, txId)
      .then((data: TxDetail[]) => { setRows(data); setLoading(false); })
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : "Failed to load.");
        setLoading(false);
      });
  }, [txId, resourceId]);

  return (
    <tr>
      <td colSpan={colSpan} style={{ padding: "0 0 4px", background: "var(--theme-shade)" }}>
        <div style={{
          margin: "0 48px 8px 48px",
          borderRadius: 8,
          border: "1px solid var(--theme-shade)",
          overflow: "hidden",
          background: "var(--theme-color)",
        }}>
          {loading && (
            <div style={{ padding: "14px 16px", color: "var(--theme-foreground)", opacity: 0.4, fontSize: 13 }}>
              Loading changes…
            </div>
          )}
          {error !== null && (
            <div style={{ padding: "14px 16px", color: "#ef4444", fontSize: 13 }}>{error}</div>
          )}
          {!loading && !error && rows.length === 0 && (
            <div style={{ padding: "14px 16px", color: "var(--theme-foreground)", opacity: 0.4, fontSize: 13 }}>
              No field changes recorded.
            </div>
          )}
          {!loading && rows.length > 0 && (
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: "var(--theme-shade)" }}>
                  {(["Field", "Action", "Change"] as string[]).map((h: string) => (
                    <th key={h} style={{
                      padding: "7px 12px", textAlign: "left", fontSize: 10, fontWeight: 700,
                      color: "var(--theme-foreground)", opacity: 0.5,
                      letterSpacing: "0.06em", textTransform: "uppercase",
                      borderBottom: "1px solid var(--theme-shade)",
                    }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row: TxDetail) => <DiffRow key={row.intId} row={row} />)}
              </tbody>
            </table>
          )}
        </div>
      </td>
    </tr>
  );
}

// ============================================================
// PageBtn
// ============================================================

function PageBtn({ onClick, disabled, active, label }: {
  onClick: () => void; disabled: boolean; active?: boolean; label: string;
}): JSX.Element {
  return (
    <button onClick={onClick} disabled={disabled} style={{
      background:   active ? "var(--theme-active)" : "transparent",
      border:       `1px solid ${active ? "var(--theme-active)" : "var(--theme-shade)"}`,
      borderRadius: 6,
      color:        disabled ? "var(--theme-foreground)" : active ? "var(--theme-activeFont)" : "var(--theme-foreground)",
      opacity:      disabled ? 0.35 : 1,
      cursor:       disabled ? "not-allowed" : "pointer",
      fontSize:     13, fontWeight: active ? 600 : 400, minWidth: 32, padding: "5px 8px",
    }}>
      {label}
    </button>
  );
}

function getPaginationRange(current: number, total: number): (number | "...")[] {
  if (total <= 7) return Array.from({ length: total }, (_: unknown, i: number): number => i + 1);
  const range: (number | "...")[] = [1];
  if (current > 3) range.push("...");
  for (let p = Math.max(2, current - 1); p <= Math.min(total - 1, current + 1); p++) range.push(p);
  if (current < total - 2) range.push("...");
  range.push(total);
  return range;
}

// ============================================================
// Main component
// ============================================================

const COL_SPAN = 7;

export function AuditLogTable({
  resourceId,
  lockedFilters,
  title = "Audit Log",
}: AuditLogTableProps): JSX.Element {

  // ── Form state (draft) ────────────────────────────────────
  const [module,      setModule]      = useState<string>("");
  const [entityType,  setEntityType]  = useState<string>("");
  const [action,      setAction]      = useState<string>("");
  const [fieldName,   setFieldName]   = useState<string>("");
  const [displayText, setDisplayText] = useState<string>("");
  const [createdBy,   setCreatedBy]   = useState<string>("");
  const [dateFrom,    setDateFrom]    = useState<string>("");
  const [dateTo,      setDateTo]      = useState<string>("");

  // ── Pagination ────────────────────────────────────────────
  const [page,       setPage]       = useState<number>(1);
  const [pageSize,   setPageSize]   = useState<number>(20);
  const [totalRows,  setTotalRows]  = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(0);

  // ── Data ──────────────────────────────────────────────────
  const [rows,    setRows]    = useState<TxSummary[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error,   setError]   = useState<string | null>(null);

  // ── Which tx is expanded ──────────────────────────────────
  const [expandedTxId, setExpandedTxId] = useState<string | null>(null);

  // ── Applied params (changes trigger fetch) ────────────────
  const [appliedFilters,  setAppliedFilters]  = useState<AuditLogFilters>(lockedFilters ?? {});
  const [appliedPage,     setAppliedPage]     = useState<number>(1);
  const [appliedPageSize, setAppliedPageSize] = useState<number>(20);
  const [includeCount,    setIncludeCount]    = useState<boolean>(true);

  // ── Fetch ─────────────────────────────────────────────────
  useEffect((): (() => void) => {
    let cancelled = false;

    async function load(): Promise<void> {
      setLoading(true);
      setError(null);
      try {
        const raw: unknown = await fetchGrouped(
          resourceId, appliedFilters, appliedPage, appliedPageSize, includeCount,
        );
        if (cancelled) return;
        setRows(extractRows<TxSummary>(raw));
        if (includeCount) {
          setTotalRows(extractTotal(raw, "totalRows"));
          setTotalPages(extractTotal(raw, "totalPages"));
        }
      } catch (e: unknown) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return (): void => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appliedFilters, appliedPage, appliedPageSize, includeCount, resourceId]);

  // ── Helpers ───────────────────────────────────────────────

  function buildFilters(): AuditLogFilters {
    const f: AuditLogFilters = {};
    if (module)      f.strModule      = module;
    if (entityType)  f.strEntityType  = entityType;
    if (action)      f.chrAction      = action as AuditLogFilters["chrAction"];
    if (fieldName)   f.strFieldName   = fieldName;
    if (displayText) f.strDisplayText = displayText;
    if (createdBy)   f.strCreatedBy   = createdBy;
    if (dateFrom)    f.dtmFrom        = dateFrom;
    if (dateTo)      f.dtmTo          = dateTo;
    return { ...f, ...lockedFilters };
  }

  function handleSearch(): void {
    setAppliedFilters(buildFilters());
    setAppliedPage(1); setAppliedPageSize(pageSize);
    setIncludeCount(true); setPage(1);
    setExpandedTxId(null);
  }

  function handleReset(): void {
    setModule(""); setEntityType(""); setAction("");
    setFieldName(""); setDisplayText(""); setCreatedBy("");
    setDateFrom(""); setDateTo("");
    setAppliedFilters(lockedFilters ?? {});
    setAppliedPage(1); setAppliedPageSize(pageSize);
    setIncludeCount(true); setPage(1);
    setExpandedTxId(null);
  }

  function handleGoToPage(p: number): void {
    setPage(p); setAppliedPage(p);
    setIncludeCount(false); setExpandedTxId(null);
  }

  function handlePageSizeChange(newSize: number): void {
    setPageSize(newSize); setAppliedPageSize(newSize);
    setAppliedPage(1); setIncludeCount(true); setPage(1);
    setExpandedTxId(null);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>): void {
    if (e.key === "Enter") handleSearch();
  }

  function toggleExpand(txId: string): void {
    setExpandedTxId((prev: string | null) => prev === txId ? null : txId);
  }

  // ── Shared styles ─────────────────────────────────────────

  const inputStyle: React.CSSProperties = {
    background: "var(--theme-shade)", border: "1px solid var(--theme-shade)",
    borderRadius: 6, color: "var(--theme-foreground)", fontSize: 13,
    padding: "6px 10px", outline: "none", width: "100%",
  };

  const labelStyle: React.CSSProperties = {
    fontSize: 11, fontWeight: 600, color: "var(--theme-foreground)", opacity: 0.6,
    letterSpacing: "0.06em", textTransform: "uppercase", display: "block", marginBottom: 4,
  };

  const thStyle: React.CSSProperties = {
    padding: "10px 12px", textAlign: "left", fontSize: 11, fontWeight: 700,
    color: "var(--theme-foreground)", opacity: 0.5, letterSpacing: "0.08em",
    textTransform: "uppercase", borderBottom: "1px solid var(--theme-shade)",
    whiteSpace: "nowrap", background: "var(--theme-color)",
  };

  const tdStyle: React.CSSProperties = {
    padding: "10px 12px", fontSize: 13, color: "var(--theme-foreground)",
    borderBottom: "1px solid var(--theme-shade)", verticalAlign: "top",
  };

  // ============================================================
  // Render
  // ============================================================

  return (
    <div style={{
      background: "var(--theme-color)", borderRadius: 12,
      border: "1px solid var(--theme-shade)", overflow: "hidden",
      fontFamily: "'IBM Plex Sans', system-ui, sans-serif",
    }}>

      {/* ── Header ── */}
      <div style={{
        padding: "20px 24px 16px", borderBottom: "1px solid var(--theme-shade)",
        display: "flex", alignItems: "center", justifyContent: "space-between",
        gap: 16, flexWrap: "wrap",
      }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "var(--theme-foreground)" }}>
            {title}
          </h2>
          {totalRows > 0 && (
            <p style={{ margin: "2px 0 0", fontSize: 13, color: "var(--theme-foreground)", opacity: 0.5 }}>
              {totalRows.toLocaleString()} transactions
            </p>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 12, color: "var(--theme-foreground)", opacity: 0.5 }}>Rows</span>
          <select
            value={pageSize}
            onChange={(e: ChangeEvent<HTMLSelectElement>): void => handlePageSizeChange(Number(e.target.value))}
            style={{ ...inputStyle, width: "auto", padding: "5px 8px" }}
          >
            {PAGE_SIZES.map((s: number) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      {/* ── Filters ── */}
      {!lockedFilters && (
        <div
          style={{ padding: "16px 24px", borderBottom: "1px solid var(--theme-shade)", background: "var(--theme-shade)" }}
          onKeyDown={handleKeyDown}
        >
          <div style={{
            display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))",
            gap: 12, marginBottom: 14,
          }}>
            <div>
              <label style={labelStyle}>Module</label>
              <select value={module} onChange={(e: ChangeEvent<HTMLSelectElement>): void => setModule(e.target.value)} style={inputStyle}>
                <option value="">All</option>
                {MODULES.map((m: string) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Entity Type</label>
              <input value={entityType} onChange={(e: ChangeEvent<HTMLInputElement>): void => setEntityType(e.target.value)} placeholder="e.g. USER" style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Action</label>
              <select value={action} onChange={(e: ChangeEvent<HTMLSelectElement>): void => setAction(e.target.value)} style={inputStyle}>
                <option value="">All</option>
                {ACTIONS.map((a: string) => (
                  <option key={a} value={a}>{ACTION_LABELS[a]?.label ?? a}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Field Name</label>
              <input value={fieldName} onChange={(e: ChangeEvent<HTMLInputElement>): void => setFieldName(e.target.value)} placeholder="e.g. strName" style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Display Text</label>
              <input value={displayText} onChange={(e: ChangeEvent<HTMLInputElement>): void => setDisplayText(e.target.value)} placeholder="Search..." style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Changed By</label>
              <input value={createdBy} onChange={(e: ChangeEvent<HTMLInputElement>): void => setCreatedBy(e.target.value)} placeholder="email..." style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>From</label>
              <input type="date" value={dateFrom} onChange={(e: ChangeEvent<HTMLInputElement>): void => setDateFrom(e.target.value)} style={inputStyle} />
            </div>
            <div>
              <div>
                <label style={labelStyle}>To</label>
                <input
                  type="date"
                  value={dateTo ? dateTo.slice(0, 10) : ""}
                  onChange={(e: ChangeEvent<HTMLInputElement>): void =>
                    setDateTo(e.target.value ? `${e.target.value}T23:59:59` : "")
                  }
                  style={inputStyle}
                />
              </div>
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <button onClick={handleReset} style={{
              background: "transparent", border: "1px solid var(--theme-shade)", borderRadius: 6,
              color: "var(--theme-foreground)", cursor: "pointer", fontSize: 13,
              padding: "7px 16px", opacity: 0.7,
            }}>Reset</button>
            <button onClick={handleSearch} disabled={loading} style={{
              background: "var(--theme-active)", border: "none", borderRadius: 6,
              color: "var(--theme-activeFont)", cursor: loading ? "not-allowed" : "pointer",
              fontSize: 13, fontWeight: 600, padding: "7px 20px", opacity: loading ? 0.6 : 1,
            }}>{loading ? "Searching…" : "Search"}</button>
          </div>
        </div>
      )}

      {/* ── Table ── */}
      <div style={{ overflowX: "auto" }}>
        {error !== null && (
          <div style={{ padding: "16px 24px", color: "#ef4444", fontSize: 14 }}>{error}</div>
        )}

        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th style={{ ...thStyle, width: 40 }}></th>
              <th style={thStyle}>When</th>
              <th style={thStyle}>Module</th>
              <th style={thStyle}>Entity</th>
              <th style={thStyle}>Actions</th>
              <th style={thStyle}>Display</th>
              <th style={thStyle}>By</th>
            </tr>
          </thead>
          <tbody>
            {loading && rows.length === 0 ? (
              <tr>
                <td colSpan={COL_SPAN} style={{ ...tdStyle, textAlign: "center", opacity: 0.4, padding: "48px" }}>
                  Loading…
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={COL_SPAN} style={{ ...tdStyle, textAlign: "center", opacity: 0.4, padding: "48px" }}>
                  No records found.
                </td>
              </tr>
            ) : (
              rows.flatMap((row: TxSummary, i: number): JSX.Element[] => {
                const isExpanded = expandedTxId === row.uidTxId;
                return [

                  // ── Summary row ──────────────────────────
                  <tr
                    key={row.uidTxId}
                    onClick={(): void => toggleExpand(row.uidTxId)}
                    style={{
                      background: i % 2 === 0 ? "var(--theme-color)" : "var(--theme-shade)",
                      opacity:    loading ? 0.5 : 1,
                      cursor:     "pointer",
                      transition: "opacity 0.15s",
                    }}
                  >
                    {/* Chevron */}
                    <td style={{ ...tdStyle, width: 40, textAlign: "center", opacity: 0.45, fontSize: 13 }}>
                      {isExpanded ? "▾" : "▸"}
                    </td>

                    {/* When + change count */}
                    <td style={{ ...tdStyle, whiteSpace: "nowrap", fontSize: 12, opacity: 0.65 }}>
                      <div>{new Date(row.dtmCreatedAt).toLocaleString()}</div>
                      <div style={{ fontSize: 10, opacity: 0.6, marginTop: 2 }}>
                        {row.intChangeCount} change{row.intChangeCount !== 1 ? "s" : ""}
                      </div>
                    </td>

                    {/* Module */}
                    <td style={{ ...tdStyle, whiteSpace: "nowrap" }}>
                      <span style={{ fontSize: 11, fontWeight: 600, color: "var(--theme-active)", fontFamily: "monospace" }}>
                        {row.strModule}
                      </span>
                    </td>

                    {/* Entity */}
                    <td style={{ ...tdStyle, fontSize: 12 }}>
                      <div style={{ fontWeight: 600 }}>{row.strEntityType}</div>
                      <div style={{ fontFamily: "monospace", fontSize: 11, marginTop: 2, opacity: 0.5 }}>
                        {row.strEntityId ?? row.intEntityId ?? "—"}
                        {row.intEntityId1 !== null && (
                          <span style={{ opacity: 0.6 }}> · {row.intEntityId1}</span>
                        )}
                      </div>
                      {row.strSubEntityKey !== null && (
                        <div style={{ fontSize: 10, marginTop: 1, opacity: 0.35 }}>
                          {row.strSubEntityKey}
                        </div>
                      )}
                    </td>

                    {/* Actions */}
                    <td style={{ ...tdStyle }}>
                      <ActionBadge actions={row.strActions} />
                    </td>

                    {/* Display */}
                    <td style={{ ...tdStyle, maxWidth: 200, fontSize: 12, opacity: 0.7 }}>
                      {row.strDisplayText ?? "—"}
                    </td>

                    {/* By */}
                    <td style={{ ...tdStyle, fontSize: 12, whiteSpace: "nowrap", opacity: 0.5 }}>
                      {row.strCreatedBy ?? "—"}
                    </td>
                  </tr>,

                  // ── Expanded detail row ──────────────────
                  ...(isExpanded ? [
                    <ExpandedDetail
                      key={`detail-${row.uidTxId}`}
                      txId={row.uidTxId}
                      resourceId={resourceId}
                      colSpan={COL_SPAN}
                    />,
                  ] : []),
                ];
              })
            )}
          </tbody>
        </table>
      </div>

      {/* ── Pagination ── */}
      {totalPages > 1 && (
        <div style={{
          padding: "14px 24px", borderTop: "1px solid var(--theme-shade)",
          display: "flex", alignItems: "center", justifyContent: "space-between",
          gap: 12, flexWrap: "wrap",
        }}>
          <span style={{ fontSize: 13, color: "var(--theme-foreground)", opacity: 0.5 }}>
            Page {page} of {totalPages.toLocaleString()}
            {totalRows > 0 && <span> · {totalRows.toLocaleString()} transactions</span>}
          </span>

          <div style={{ display: "flex", gap: 4 }}>
            <PageBtn onClick={(): void => handleGoToPage(1)}        disabled={page === 1}          label="«" />
            <PageBtn onClick={(): void => handleGoToPage(page - 1)} disabled={page === 1}          label="‹" />
            {getPaginationRange(page, totalPages).map(
              (p: number | "...", i: number): JSX.Element =>
                p === "..." ? (
                  <span key={`e${i}`} style={{ padding: "5px 8px", color: "var(--theme-foreground)", opacity: 0.4, fontSize: 13 }}>…</span>
                ) : (
                  <PageBtn key={p} onClick={(): void => handleGoToPage(p as number)} disabled={p === page} active={p === page} label={String(p)} />
                )
            )}
            <PageBtn onClick={(): void => handleGoToPage(page + 1)}   disabled={page === totalPages} label="›" />
            <PageBtn onClick={(): void => handleGoToPage(totalPages)} disabled={page === totalPages} label="»" />
          </div>
        </div>
      )}

    </div>
  );
}