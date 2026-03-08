"use client";

import { useEffect, useState } from "react";
import LookupTable from "@/components/data-management/LookupTable";
import { CATEGORY_CONFIG } from "@/app/(app)/data-management/categories";
import { useSideNavContext } from "@/context/SideNavContext";
import { getResourceChildren } from "@/lib/api";
import { usePathname } from "next/navigation";

type TableConfig = {
  name: string;
  type: "lookup" | "custom";
  lookup?: string;
  component?: string;
};

export default function ClientCategoryPage({ category }: { category: string }) {
  const [tables, setTables] = useState<TableConfig[]>([]);
  const [selectedTable, setSelectedTable] = useState<TableConfig | null>(null);
  const { selectedResource } = useSideNavContext();
  const [categories, setCategories] = useState<any[]>([]);
  const [tableResourceId, setTableResourceId] = useState<number | null>(null);

  function loadTables() {
    const config = CATEGORY_CONFIG[category];
    if (!config) return;

    setTables(config.tables);
    setSelectedTable(config.tables[0]);

    // Ensure categories have been populated before trying to find the resource
    if (categories.length === 0) return;

    const resource = categories.find((r) => r.strName === config.tables[0].name);

    if (resource) {
      setTableResourceId(resource.intId);
    }
  }

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const result = await getResourceChildren(selectedResource);
        setCategories(result);
      } catch (err) {
        console.error("Failed to load categories", err);
      }
    };

    fetchCategories();
  }, [selectedResource]);

  useEffect(() => {
    if (categories.length > 0) {
      loadTables();
    }
  }, [categories]);

  return (
    <div
      className="p-4 space-y-4"
      style={{
        backgroundColor: "var(--theme-color)",
        color: "var(--theme-foreground)",
      }}
    >
      {/* Title and Description */}
      <h1
        className="text-xl font-semibold"
        style={{ color: "var(--theme-foreground)" }}
      >
        {CATEGORY_CONFIG[category]?.title}
      </h1>
      <p
        className="text-sm"
        style={{ color: "var(--theme-foreground)" }}
      >
        {CATEGORY_CONFIG[category]?.description}
      </p>

      {/* Dropdown Selector */}
      <div className="mb-4 w-full max-w-xs flex items-center space-x-4">
        <label className="text-xs font-medium" style={{ color: "var(--theme-foreground)" }}>Select Table</label>
        <select
          value={selectedTable?.name || ""}
          onChange={(e) => {
            const table = tables.find((t) => t.name === e.target.value);
            if (!table) return;
            setSelectedTable(table);
            const resource = categories.find((r) => r.strName === table.name);
            if (resource) {
              setTableResourceId(resource.intId);
            }
          }}
          className="border-2 border-gray-300 rounded-lg py-2 px-4 text-sm transition-all duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-[var(--theme-active)] focus:border-[var(--theme-active)]"
          style={{
            backgroundColor: "var(--theme-shade)",
            color: "var(--theme-foreground)",
          }}
        >
          {tables.map((table) => (
            <option key={table.name} value={table.name}>
              {table.name}
            </option>
          ))}
        </select>
      </div>
      {/* Render table */}
      {selectedTable && selectedTable.type === "lookup" && (
        <LookupTable
          title={selectedTable.name}
          resourceId={tableResourceId}
          tableName={selectedTable.lookup!}
        />
      )}

      {/* Custom components */}
      {selectedTable?.type === "custom" && selectedTable.component === "roles" && (
        <div className="text-center mt-4" style={{ color: "var(--theme-foreground)" }}>
          Roles manager coming soon...
        </div>
      )}
    </div>
  );
}