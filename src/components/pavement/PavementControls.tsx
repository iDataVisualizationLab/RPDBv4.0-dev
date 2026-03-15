'use client';

import React, { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { PavementLayer, SubLayer } from "./types";
import { getLookupList } from "@/lib/api";
import SearchSelect from "@/components/ui/SearchSelect";

type TabKey = "pavement" | "surface" | "base" | "subbase" | "subgrade";

interface LookupItem {
  intId: number;
  strName: string;
}

interface Props {
  layers: PavementLayer[];
  setLayers: React.Dispatch<React.SetStateAction<PavementLayer[]>>;

  pavementTypes: { value: number; label: string }[];
  setPavementTypes: React.Dispatch<
    React.SetStateAction<{ value: number; label: string }[]>
  >;

  pavementThickness: number;
  setPavementThickness: React.Dispatch<React.SetStateAction<number>>;
}

/* =========================================================
   Lookup table per tab
========================================================= */
const TAB_LOOKUP: Record<TabKey, string | null> = {
  pavement: "lkPavementType",
  surface: "lkSurfaceTexture",
  base: "lkBaseType",
  subbase: "lkSubbaseType",
  subgrade: "lkSubgradeTreat"
};

export default function PavementControls({
  layers,
  setLayers,
  pavementTypes,
  setPavementTypes,
  pavementThickness,
  setPavementThickness
}: Props) {

  const [activeTab, setActiveTab] = useState<TabKey>("pavement");
  const [lookupOptions, setLookupOptions] = useState<
    Record<string, LookupItem[]>
  >({});

  /* =========================================================
     Load lookup tables ONCE
  ========================================================= */
  useEffect(() => {
    const tables = Object.values(TAB_LOOKUP).filter(Boolean) as string[];

    Promise.all(
      tables.map(t =>
        getLookupList(t).then(list => [t, list] as const)
      )
    ).then(results => {
      const map: Record<string, LookupItem[]> = {};
      results.forEach(([table, list]) => {
        map[table] = list;
      });
      setLookupOptions(map);
    });
  }, []);

  /* =========================
     Helpers
  ========================= */
  function updateSubLayer(
    layerId: string,
    subId: string,
    changes: Partial<SubLayer>
  ) {
    setLayers(prev =>
      prev.map(layer =>
        layer.id === layerId
          ? {
              ...layer,
              subLayers: layer.subLayers.map(sub =>
                sub.id === subId ? { ...sub, ...changes } : sub
              )
            }
          : layer
      )
    );
  }

  function addSubLayer(layerId: string) {
    setLayers(prev =>
      prev.map(layer =>
        layer.id === layerId
          ? {
              ...layer,
              subLayers: [
                ...layer.subLayers,
                {
                  id: crypto.randomUUID(),
                  name: "New Layer",

                  /* unknown from DB */
                  actualThickness: null,

                  /* fallback for drawing only */
                  thickness: 10,

                  /* controls ? vs number */
                  showThickness: false,

                  types: [],
                  color: layer.color,
                  value: null as any
                }
              ]
            }
          : layer
      )
    );
  }

  function deleteSubLayer(layerId: string, subId: string) {
    setLayers(prev =>
      prev.map(layer =>
        layer.id === layerId
          ? {
              ...layer,
              subLayers: layer.subLayers.filter(sub => sub.id !== subId)
            }
          : layer
      )
    );
  }

  function getLayerByTab(tab: TabKey) {
    return layers.find(l => l.id === tab);
  }

  /* =========================
     Render
  ========================= */
  return (
    <div className="flex-1 space-y-4">

      {/* =========================
         Tabs
      ========================= */}
      <div className="flex border-b">
        {[
          ["pavement", "Pavement"],
          ["surface", "Surface"],
          ["base", "Base"],
          ["subbase", "Subbase"],
          ["subgrade", "Subgrade"]
        ].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setActiveTab(key as TabKey)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition
              ${activeTab === key
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-gray-500 hover:text-gray-700"}
            `}
          >
            {label}
          </button>
        ))}
      </div>

      {/* =========================
         Pavement (Overall)
      ========================= */}
      {activeTab === "pavement" && (
        <div className="border rounded p-4 space-y-3">
          <h3 className="font-semibold">Pavement (Overall)</h3>

          <SearchSelect
            options={lookupOptions["lkPavementType"] ?? []}
            isMulti
            value={pavementTypes.map(p => p.value)}
            onChange={ids =>
              setPavementTypes(
                (ids as number[]).map(id => {
                  const hit = lookupOptions["lkPavementType"]
                    ?.find(o => o.intId === id);
                  return hit
                    ? { value: hit.intId, label: hit.strName }
                    : null;
                }).filter(Boolean) as any
              )
            }
          />

          <div className="flex items-center gap-2 hidden">
            <label className="text-sm">Design Thickness</label>
            <input
              type="number"
              className="border px-2 py-1 w-24"
              value={pavementThickness}
              onChange={e => setPavementThickness(+e.target.value)}
            />
            <span className="text-xs text-gray-500">in.</span>
          </div>
        </div>
      )}

      {/* =========================
         Structural Layers
      ========================= */}
      {activeTab !== "pavement" && (() => {
        const layer = getLayerByTab(activeTab);
        const lookupKey = TAB_LOOKUP[activeTab];

        if (!layer || !lookupKey) return null;

        return (
          <div className="border rounded p-4 space-y-4">
            <h3 className="font-semibold">{layer.name}</h3>

            {layer.subLayers.map(sub => (
              <div key={sub.id} className="border p-3 rounded space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Sub-layer</span>
                  <button
                    onClick={() => deleteSubLayer(layer.id, sub.id)}
                    className="text-gray-400 hover:text-red-600"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                <SearchSelect
                  options={lookupOptions[lookupKey] ?? []}
                  isMulti
                  value={sub.types.map(t => t.value)}
                  onChange={ids =>
                    updateSubLayer(layer.id, sub.id, {
                      types: (ids as number[]).map(id => {
                        const hit = lookupOptions[lookupKey]
                          ?.find(o => o.intId === id);
                        return hit
                          ? { value: hit.intId, label: hit.strName }
                          : null;
                      }).filter(Boolean) as any
                    })
                  }
                />

                <div className="flex items-center gap-2">
                  <label className="text-sm">Thickness</label>
                  <input
                    type="number"
                    className="border px-2 py-1 w-24"
                    value={sub.actualThickness ?? ""}
                    placeholder="?"
                    onChange={e => {
                      const v = e.target.value;
                      updateSubLayer(layer.id, sub.id, {
                        actualThickness: v === "" ? null : +v,
                        thickness: v === "" ? sub.thickness : +v,
                        showThickness: v !== ""
                      });
                    }}
                  />
                  <span className="text-xs text-gray-500">in.</span>
                </div>
              </div>
            ))}

            <button
              onClick={() => addSubLayer(layer.id)}
              className="text-sm text-blue-600 hover:underline"
            >
              + Add sub-layer
            </button>
          </div>
        );
      })()}
    </div>
  );
}
