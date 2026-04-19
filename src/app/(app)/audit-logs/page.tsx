'use client';

import { AuditLogTable } from "@/components/audit-logs";
import { useSideNavContext } from "@/context/SideNavContext";

export default function AuditLogPage() {
  const { selectedResource } = useSideNavContext();

  return (
    <main style={{
    //   minHeight:  "100vh",
      background: "var(--theme-color)",
      padding:    "32px 24px",
    }}>
      <div style={{ maxWidth: 1400, margin: "0 auto" }}>

        {/* Page heading */}
        <div style={{ marginBottom: 28 }}>
          <h1 style={{
            margin:        0,
            fontSize:      28,
            fontWeight:    800,
            color:         "var(--theme-foreground)",
            letterSpacing: "-0.02em",
            fontFamily:    "'IBM Plex Sans', system-ui, sans-serif",
          }}>
            Audit Log
          </h1>
          <p style={{
            margin:     "6px 0 0",
            fontSize:   14,
            color:      "var(--theme-foreground)",
            opacity:    0.5,
            fontFamily: "'IBM Plex Sans', system-ui, sans-serif",
          }}>
            Full history of all system changes — filter by module, entity, action, field, or user.
          </p>
        </div>

        {/* Table */}
        <AuditLogTable
          resourceId={selectedResource ?? 0}
          title="All Changes"
        />

      </div>
    </main>
  );
}