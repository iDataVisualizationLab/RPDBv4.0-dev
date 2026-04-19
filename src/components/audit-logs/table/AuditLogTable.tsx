"use client";

import { useState, useEffect, ChangeEvent, KeyboardEvent } from "react";
import {
  AuditLogFilters,
  TxSummary,
  TxDetail,
  TxSummaryResponse,
  getAuditLogGrouped,
  getAuditLogTxDetail,
} from "@/lib/api/auditLog";

interface ActionMeta { label: string; color: string }

const ACTION_LABELS: Record<string, ActionMeta> = {
  C: { label: "CREATE", color: "#22c55e" },
  U: { label: "UPDATE", color: "#f59e0b" },
  D: { label: "DELETE", color: "#ef4444" },
  X: { label: "PERMANENT DELETE", color: "#8b5cf6" },
};

const MODULES: string[] = ["AUTH", "SECTION", "PMIS", "LOOKUP"];
const ACTIONS: string[] = ["C", "U", "D", "X"];
const PAGE_SIZES: number[] = [10, 20, 50, 100];
const COL_SPAN = 7;

interface AuditLogTableProps {
  resourceId: number;
  lockedFilters?: AuditLogFilters;
  title?: string;
}

function ActionBadge({ actions }: { actions: string }): JSX.Element {
  const parts = actions.split(",").map((s: string) => s.trim()).filter(Boolean);
  return (
    <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
      {parts.map((a: string) => {
        const meta: ActionMeta = ACTION_LABELS[a] ?? { label: a, color: "#6b7280" };
        return (
          <span key={a} style={{ display: "inline-block", padding: "2px 6px", borderRadius: 4, fontSize: 10, fontWeight: 700, letterSpacing: "0.06em", color: meta.color, background: `${meta.color}18`, border: `1px solid ${meta.color}40`, fontFamily: "monospace" }}>
            {meta.label}
          </span>
        );
      })}
    </div>
  );
}

function DiffRow({ row }: { row: TxDetail }): JSX.Element {
  const [expanded, setExpanded] = useState<boolean>(false);
  const MAX = 80;
  function trunc(v: string | null): string {
    if (!v) return "—";
    return v.length > MAX && !expanded ? v.slice(0, MAX) + "…" : v;
  }
  const needsExpand = (row.strOldValue !== null && row.strOldValue.length > MAX) || (row.strNewValue !== null && row.strNewValue.length > MAX);
  const meta: ActionMeta = ACTION_LABELS[row.chrAction] ?? { label: row.chrAction, color: "#6b7280" };
  return (
    <tr style={{ borderBottom: "1px solid var(--theme-shade)" }}>
      <td style={{ padding: "8px 12px", fontSize: 12, fontFamily: "monospace", color: "#a78bfa", whiteSpace: "nowrap", verticalAlign: "top" }}>{row.strFieldName ?? "—"}</td>
      <td style={{ padding: "8px 12px", verticalAlign: "top", whiteSpace: "nowrap" }}>
        <span style={{ fontSize: 10, fontWeight: 700, color: meta.color, background: `${meta.color}18`, border: `1px solid ${meta.color}40`, padding: "1px 5px", borderRadius: 3, fontFamily: "monospace" }}>{meta.label}</span>
      </td>
      <td style={{ padding: "8px 12px", fontSize: 12, verticalAlign: "top" }}>
        {row.strOldValue !== null && <div style={{ color: "#ef4444", fontFamily: "monospace" }}><span style={{ opacity: 0.5 }}>{"− "}</span>{trunc(row.strOldValue)}</div>}
        {row.strNewValue !== null && <div style={{ color: "#22c55e", fontFamily: "monospace" }}><span style={{ opacity: 0.5 }}>{"+ "}</span>{trunc(row.strNewValue)}</div>}
        {needsExpand && <button onClick={(): void => setExpanded((p) => !p)} style={{ background: "none", border: "none", color: "var(--theme-foreground)", opacity: 0.5, cursor: "pointer", fontSize: 10, padding: 0, marginTop: 2 }}>{expanded ? "show less" : "show more"}</button>}
      </td>
    </tr>
  );
}

function ExpandedDetail({ txId, resourceId, colSpan }: { txId: string; resourceId: number; colSpan: number }): JSX.Element {
  const [rows, setRows] = useState<TxDetail[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect((): void => {
    getAuditLogTxDetail(resourceId, txId)
      .then((data: TxDetail[]) => { setRows(data); setLoading(false); })
      .catch((e: unknown) => { setError(e instanceof Error ? e.message : "Failed to load."); setLoading(false); });
  }, [txId, resourceId]);

  // Split root entity rows vs sub-entity rows, group sub by strSubEntityKey
  const rootRows = rows.filter((r: TxDetail) => !r.strSubEntityKey);
  const subGroups = rows
    .filter((r: TxDetail) => !!r.strSubEntityKey)
    .reduce((acc: Record<string, TxDetail[]>, r: TxDetail) => {
      const key = r.strSubEntityKey!;
      if (!acc[key]) acc[key] = [];
      acc[key].push(r);
      return acc;
    }, {});

  const theadRow = (
    <tr style={{ background: "var(--theme-shade)" }}>
      {(["Field", "Action", "Change"] as string[]).map((h: string) => (
        <th key={h} style={{ padding: "7px 12px", textAlign: "left", fontSize: 10, fontWeight: 700, color: "var(--theme-foreground)", opacity: 0.5, letterSpacing: "0.06em", textTransform: "uppercase", borderBottom: "1px solid var(--theme-shade)" }}>{h}</th>
      ))}
    </tr>
  );

  return (
    <tr>
      <td colSpan={colSpan} style={{ padding: "0 0 4px", background: "var(--theme-shade)" }}>
        <div style={{ margin: "0 48px 8px 48px", borderRadius: 8, border: "1px solid var(--theme-shade)", overflow: "hidden", background: "var(--theme-color)" }}>
          {loading && <div style={{ padding: "14px 16px", color: "var(--theme-foreground)", opacity: 0.4, fontSize: 13 }}>Loading changes…</div>}
          {error !== null && <div style={{ padding: "14px 16px", color: "#ef4444", fontSize: 13 }}>{error}</div>}
          {!loading && !error && rows.length === 0 && (
            <div style={{ padding: "14px 16px", color: "var(--theme-foreground)", opacity: 0.4, fontSize: 13 }}>No field changes recorded.</div>
          )}
          {!loading && rows.length > 0 && (
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>{theadRow}</thead>
              <tbody>
                {/* ── Root entity field changes (ASSET) ── */}
                {rootRows.map((row: TxDetail) => <DiffRow key={row.intId} row={row} />)}

                {/* ── Sub-entity changes (ASSETCSJ), grouped by key ── */}
                {Object.entries(subGroups).map(([key, groupRows]: [string, TxDetail[]]) => (
                  <>
                    <tr key={`subheader-${key}`}>
                      <td colSpan={3} style={{
                        padding: "6px 12px",
                        fontSize: 10,
                        fontWeight: 700,
                        letterSpacing: "0.07em",
                        textTransform: "uppercase",
                        fontFamily: "monospace",
                        color: "#a78bfa",
                        background: "rgba(167,139,250,0.07)",
                        borderTop: "2px solid rgba(167,139,250,0.25)",
                        borderBottom: "1px solid rgba(167,139,250,0.15)",
                      }}>
                        {/* Show displayText if available, fallback to raw key */}
                        ⬡ {groupRows[0].strEntityType} — {groupRows[0].strDisplayText ?? key}
                        <span style={{ opacity: 0.4, marginLeft: 8, fontWeight: 400 }}>{key}</span>
                      </td>
                    </tr>
                    {groupRows.map((row: TxDetail) => <DiffRow key={row.intId} row={row} />)}
                  </>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </td>
    </tr>
  );
}


function Pagination({ page, pageSize, totalRows, totalPages, onPageChange, onPageSizeChange }: { page: number; pageSize: number; totalRows: number; totalPages: number; onPageChange: (p: number) => void; onPageSizeChange: (s: number) => void }): JSX.Element {
  const start = totalRows === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalRows);
  const MAX_VISIBLE = 5;
  const half = Math.floor(MAX_VISIBLE / 2);
  let startPage = Math.max(1, page - half);
  let endPage = Math.min(totalPages, startPage + MAX_VISIBLE - 1);
  if (endPage - startPage < MAX_VISIBLE - 1) startPage = Math.max(1, endPage - MAX_VISIBLE + 1);
  const pages: number[] = [];
  for (let i = startPage; i <= endPage; i++) pages.push(i);
  const btnBase: React.CSSProperties = { padding: "6px 12px", fontSize: 13, cursor: "pointer", border: "1px solid var(--theme-shade)", background: "var(--theme-color)", color: "var(--theme-foreground)" };
  const btnDisabled: React.CSSProperties = { ...btnBase, opacity: 0.35, cursor: "not-allowed" };
  const btnActive: React.CSSProperties = { ...btnBase, background: "var(--theme-active)", color: "var(--theme-activeFont)", fontWeight: 600 };
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12, borderTop: "1px solid var(--theme-shade)", padding: "12px 24px", background: "var(--theme-color)", fontSize: 13, color: "var(--theme-foreground)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <span style={{ opacity: 0.6 }}>Showing <strong>{start}</strong> to <strong>{end}</strong> of <strong>{totalRows.toLocaleString()}</strong> transactions</span>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ opacity: 0.6 }}>Rows:</span>
          <select value={pageSize} onChange={(e: ChangeEvent<HTMLSelectElement>): void => onPageSizeChange(Number(e.target.value))} style={{ background: "var(--theme-color)", border: "1px solid var(--theme-shade)", borderRadius: 6, color: "var(--theme-foreground)", fontSize: 13, padding: "4px 8px", cursor: "pointer", outline: "none" }}>
            {PAGE_SIZES.map((s: number) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>
      <nav style={{ display: "flex", alignItems: "center" }}>
        <button disabled={page === 1} onClick={(): void => onPageChange(page - 1)} style={page === 1 ? { ...btnDisabled, borderRadius: "6px 0 0 6px" } : { ...btnBase, borderRadius: "6px 0 0 6px" }}>‹</button>
        {startPage > 1 && (<><button onClick={(): void => onPageChange(1)} style={{ ...btnBase, marginLeft: -1 }}>1</button>{startPage > 2 && <span style={{ ...btnBase, marginLeft: -1, cursor: "default", opacity: 0.4 }}>…</span>}</>)}
        {pages.map((p: number) => (<button key={p} onClick={(): void => onPageChange(p)} style={{ ...(p === page ? btnActive : btnBase), marginLeft: -1 }}>{p}</button>))}
        {endPage < totalPages && (<>{endPage < totalPages - 1 && <span style={{ ...btnBase, marginLeft: -1, cursor: "default", opacity: 0.4 }}>…</span>}<button onClick={(): void => onPageChange(totalPages)} style={{ ...btnBase, marginLeft: -1 }}>{totalPages}</button></>)}
        <button disabled={page === totalPages || totalPages === 0} onClick={(): void => onPageChange(page + 1)} style={(page === totalPages || totalPages === 0) ? { ...btnDisabled, marginLeft: -1, borderRadius: "0 6px 6px 0" } : { ...btnBase, marginLeft: -1, borderRadius: "0 6px 6px 0" }}>›</button>
      </nav>
    </div>
  );
}

export function AuditLogTable({ resourceId, lockedFilters, title = "Audit Log" }: AuditLogTableProps): JSX.Element {
  const [module, setModule] = useState<string>("");
  const [entityType, setEntityType] = useState<string>("");
  const [action, setAction] = useState<string>("");
  const [fieldName, setFieldName] = useState<string>("");
  const [displayText, setDisplayText] = useState<string>("");
  const [createdBy, setCreatedBy] = useState<string>("");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(20);
  const [totalRows, setTotalRows] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [rows, setRows] = useState<TxSummary[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedTxId, setExpandedTxId] = useState<string | null>(null);
  const [appliedFilters, setAppliedFilters] = useState<AuditLogFilters>(lockedFilters ?? {});
  const [appliedPage, setAppliedPage] = useState<number>(1);
  const [appliedPageSize, setAppliedPageSize] = useState<number>(20);
  const [includeCount, setIncludeCount] = useState<boolean>(true);

  useEffect((): (() => void) => {
    let cancelled = false;
    async function load(): Promise<void> {
      setLoading(true);
      setError(null);
      try {
        const result: TxSummaryResponse = await getAuditLogGrouped(resourceId, appliedFilters, appliedPage, appliedPageSize, includeCount);
        if (cancelled) return;
        setRows(result.data ?? []);
        if (result.totalRows !== null && result.totalRows !== undefined) setTotalRows(Number(result.totalRows));
        if (result.totalPages !== null && result.totalPages !== undefined) setTotalPages(Number(result.totalPages));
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

  function buildFilters(): AuditLogFilters {
    const f: AuditLogFilters = {};
    if (module) f.strModule = module;
    if (entityType) f.strEntityType = entityType;
    if (action) f.chrAction = action as AuditLogFilters["chrAction"];
    if (fieldName) f.strFieldName = fieldName;
    if (displayText) f.strDisplayText = displayText;
    if (createdBy) f.strCreatedBy = createdBy;
    if (dateFrom) f.dtmFrom = dateFrom;
    if (dateTo) f.dtmTo = dateTo;
    return { ...f, ...lockedFilters };
  }

  function handleSearch(): void { setAppliedFilters(buildFilters()); setAppliedPage(1); setAppliedPageSize(pageSize); setIncludeCount(true); setPage(1); setExpandedTxId(null); }
  function handleReset(): void { setModule(""); setEntityType(""); setAction(""); setFieldName(""); setDisplayText(""); setCreatedBy(""); setDateFrom(""); setDateTo(""); setAppliedFilters(lockedFilters ?? {}); setAppliedPage(1); setAppliedPageSize(pageSize); setIncludeCount(true); setPage(1); setExpandedTxId(null); }
  function handleGoToPage(p: number): void { setPage(p); setAppliedPage(p); setIncludeCount(false); setExpandedTxId(null); }
  function handlePageSizeChange(newSize: number): void { setPageSize(newSize); setAppliedPageSize(newSize); setAppliedPage(1); setIncludeCount(true); setPage(1); setExpandedTxId(null); }
  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>): void { if (e.key === "Enter") handleSearch(); }
  function toggleExpand(txId: string): void { setExpandedTxId((prev: string | null) => prev === txId ? null : txId); }

  const inputStyle: React.CSSProperties = { background: "var(--theme-shade)", border: "1px solid var(--theme-shade)", borderRadius: 6, color: "var(--theme-foreground)", fontSize: 13, padding: "6px 10px", outline: "none", width: "100%" };
  const labelStyle: React.CSSProperties = { fontSize: 11, fontWeight: 600, color: "var(--theme-foreground)", opacity: 0.6, letterSpacing: "0.06em", textTransform: "uppercase", display: "block", marginBottom: 4 };
  const thStyle: React.CSSProperties = { padding: "10px 12px", textAlign: "left", fontSize: 11, fontWeight: 700, color: "var(--theme-foreground)", opacity: 0.5, letterSpacing: "0.08em", textTransform: "uppercase", borderBottom: "1px solid var(--theme-shade)", whiteSpace: "nowrap", background: "var(--theme-color)" };
  const tdStyle: React.CSSProperties = { padding: "10px 12px", fontSize: 13, color: "var(--theme-foreground)", borderBottom: "1px solid var(--theme-shade)", verticalAlign: "top" };

  return (
    <div style={{
      background: "var(--theme-color)",
      borderRadius: 12,
      border: "1px solid var(--theme-shade)",
      overflow: "hidden",
      fontFamily: "'IBM Plex Sans', system-ui, sans-serif",
      display: "flex",
      flexDirection: "column",
      height: "100%",
    }}>
      <div style={{ padding: "20px 24px 16px", borderBottom: "1px solid var(--theme-shade)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "var(--theme-foreground)" }}>{title}</h2>
      </div>

      {!lockedFilters && (
        <div style={{ padding: "16px 24px", borderBottom: "1px solid var(--theme-shade)", background: "var(--theme-shade)" }} onKeyDown={handleKeyDown}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: 12, marginBottom: 14 }}>
            <div><label style={labelStyle}>Module</label><select value={module} onChange={(e: ChangeEvent<HTMLSelectElement>): void => setModule(e.target.value)} style={inputStyle}><option value="">All</option>{MODULES.map((m: string) => <option key={m} value={m}>{m}</option>)}</select></div>
            <div><label style={labelStyle}>Entity Type</label><input value={entityType} onChange={(e: ChangeEvent<HTMLInputElement>): void => setEntityType(e.target.value)} placeholder="e.g. USER" style={inputStyle} /></div>
            <div><label style={labelStyle}>Action</label><select value={action} onChange={(e: ChangeEvent<HTMLSelectElement>): void => setAction(e.target.value)} style={inputStyle}><option value="">All</option>{ACTIONS.map((a: string) => <option key={a} value={a}>{ACTION_LABELS[a]?.label ?? a}</option>)}</select></div>
            <div><label style={labelStyle}>Field Name</label><input value={fieldName} onChange={(e: ChangeEvent<HTMLInputElement>): void => setFieldName(e.target.value)} placeholder="e.g. strName" style={inputStyle} /></div>
            <div><label style={labelStyle}>Display Text</label><input value={displayText} onChange={(e: ChangeEvent<HTMLInputElement>): void => setDisplayText(e.target.value)} placeholder="Search..." style={inputStyle} /></div>
            <div><label style={labelStyle}>Changed By</label><input value={createdBy} onChange={(e: ChangeEvent<HTMLInputElement>): void => setCreatedBy(e.target.value)} placeholder="email..." style={inputStyle} /></div>
            <div><label style={labelStyle}>From</label><input type="date" value={dateFrom} onChange={(e: ChangeEvent<HTMLInputElement>): void => setDateFrom(e.target.value)} style={inputStyle} /></div>
            <div><label style={labelStyle}>To</label><input type="date" value={dateTo ? dateTo.slice(0, 10) : ""} onChange={(e: ChangeEvent<HTMLInputElement>): void => setDateTo(e.target.value ? `${e.target.value}T23:59:59` : "")} style={inputStyle} /></div>
          </div>
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <button onClick={handleReset} style={{ background: "transparent", border: "1px solid var(--theme-shade)", borderRadius: 6, color: "var(--theme-foreground)", cursor: "pointer", fontSize: 13, padding: "7px 16px", opacity: 0.7 }}>Reset</button>
            <button onClick={handleSearch} disabled={loading} style={{ background: "var(--theme-active)", border: "none", borderRadius: 6, color: "var(--theme-activeFont)", cursor: loading ? "not-allowed" : "pointer", fontSize: 13, fontWeight: 600, padding: "7px 20px", opacity: loading ? 0.6 : 1 }}>{loading ? "Searching…" : "Search"}</button>
          </div>
        </div>
      )}

      <div style={{ overflowX: "auto", overflowY: "auto", flex: 1, minHeight: 0 }}>
        {error !== null && <div style={{ padding: "16px 24px", color: "#ef4444", fontSize: 14 }}>{error}</div>}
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
              <tr><td colSpan={COL_SPAN} style={{ ...tdStyle, textAlign: "center", opacity: 0.4, padding: "48px" }}>Loading…</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={COL_SPAN} style={{ ...tdStyle, textAlign: "center", opacity: 0.4, padding: "48px" }}>No records found.</td></tr>
            ) : (
              rows.flatMap((row: TxSummary, i: number): JSX.Element[] => {
                const isExpanded = expandedTxId === row.uidTxId;
                return [
                  <tr key={row.uidTxId} onClick={(): void => toggleExpand(row.uidTxId)} style={{ background: i % 2 === 0 ? "var(--theme-color)" : "var(--theme-shade)", opacity: loading ? 0.5 : 1, cursor: "pointer", transition: "opacity 0.15s" }}>
                    <td style={{ ...tdStyle, width: 40, textAlign: "center", opacity: 0.45, fontSize: 13 }}>{isExpanded ? "▾" : "▸"}</td>
                    <td style={{ ...tdStyle, whiteSpace: "nowrap", fontSize: 12, opacity: 0.65 }}>
                      <div>{new Date(row.dtmCreatedAt).toLocaleString()}</div>
                      <div style={{ fontSize: 10, opacity: 0.6, marginTop: 2 }}>{row.intChangeCount} change{row.intChangeCount !== 1 ? "s" : ""}</div>
                    </td>
                    <td style={{ ...tdStyle, whiteSpace: "nowrap" }}><span style={{ fontSize: 11, fontWeight: 600, color: "var(--theme-active)", fontFamily: "monospace" }}>{row.strModule}</span></td>
                    <td style={{ ...tdStyle, fontSize: 12 }}>
                      <div style={{ fontWeight: 600 }}>{row.strEntityType}</div>
                      <div style={{ fontFamily: "monospace", fontSize: 11, marginTop: 2, opacity: 0.5 }}>
                        {row.strEntityId ?? row.intEntityId ?? "—"}
                        {row.intEntityId1 !== null && <span style={{ opacity: 0.6 }}> · {row.intEntityId1}</span>}
                      </div>
                      {row.strSubEntityKey !== null && <div style={{ fontSize: 10, marginTop: 1, opacity: 0.35 }}>{row.strSubEntityKey}</div>}
                    </td>
                    <td style={{ ...tdStyle }}><ActionBadge actions={row.strActions} /></td>
                    <td style={{ ...tdStyle, maxWidth: 200, fontSize: 12, opacity: 0.7 }}>{row.strDisplayText ?? "—"}</td>
                    <td style={{ ...tdStyle, fontSize: 12, whiteSpace: "nowrap", opacity: 0.5 }}>{row.strCreatedBy ?? "—"}</td>
                  </tr>,
                  ...(isExpanded ? [<ExpandedDetail key={`detail-${row.uidTxId}`} txId={row.uidTxId} resourceId={resourceId} colSpan={COL_SPAN} />] : []),
                ];
              })
            )}
          </tbody>
        </table>
      </div>

      {totalRows > 0 && (
        <Pagination page={page} pageSize={pageSize} totalRows={totalRows} totalPages={totalPages} onPageChange={handleGoToPage} onPageSizeChange={handlePageSizeChange} />
      )}
    </div>
  );
}