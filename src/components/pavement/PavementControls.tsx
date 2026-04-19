'use client';

import React, { useEffect, useState } from "react";
import { Trash2, Plus, ChevronDown, ChevronRight } from "lucide-react";
import { PavementLayer, SubLayer } from "./types";
import { getLookupList } from "@/lib/api";
import SearchSelect from "@/components/ui/SearchSelect";

/* ============================================================
   TYPES
============================================================ */
export interface SlabRow {
  id:             string;
  intId:          number | null;   // ← DB identity, null for new rows
  types:          { value: number; label: string }[];
  actualThickness: number | null;
  thickness:      number;
  showThickness:  boolean;
}



export interface PavementGroup {
  id: string;
  pavType: { value: number; label: string } | null;
  surfaceTypes: { value: number; label: string }[];
  slabRows: SlabRow[];
  sectionDataPavementTypeId: number | null;
}

type TabKey = "pavement" | "base" | "subbase" | "subgrade";

interface LookupItem {
  intId: number;
  strName: string;
}

interface Props {
  layers: PavementLayer[];
  setLayers: React.Dispatch<React.SetStateAction<PavementLayer[]>>;
  pavementGroups: PavementGroup[];
  setPavementGroups: React.Dispatch<React.SetStateAction<PavementGroup[]>>;
  pavementTypes: { value: number; label: string }[];
  setPavementTypes: React.Dispatch<React.SetStateAction<{ value: number; label: string }[]>>;
  pavementThickness: number;
  setPavementThickness: React.Dispatch<React.SetStateAction<number>>;
}

/* ============================================================
   FACTORIES
============================================================ */
export function emptySlabRow(): SlabRow {
  return {
    id:             crypto.randomUUID(),
    intId:          null,           // ← new rows have no DB identity
    types:          [],
    actualThickness: null,
    thickness:      10,
    showThickness:  false
  };
}
export function emptyPavementGroup(): PavementGroup {
  return {
    id: crypto.randomUUID(),
    pavType: null,
    surfaceTypes: [],
    slabRows: [emptySlabRow()],
    sectionDataPavementTypeId: null
  };
}

/* ============================================================
   COMPONENT
============================================================ */
export default function PavementControls({
  layers, setLayers,
  pavementGroups, setPavementGroups,
  pavementTypes, setPavementTypes,
  pavementThickness, setPavementThickness
}: Props) {

  const [activeTab, setActiveTab]           = useState<TabKey>("pavement");
  const [lookupOptions, setLookupOptions]   = useState<Record<string, LookupItem[]>>({});
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(
    () => new Set(pavementGroups.map(g => g.id))
  );

  useEffect(() => {
    setExpandedGroups(new Set(pavementGroups.map(g => g.id)));
  }, [pavementGroups.map(g => g.id).join(",")]);

  useEffect(() => {
    Promise.all([
      "lkPavementType", "lkSurfaceTexture", "lkSlab",
      "lkBaseType", "lkSubbaseType", "lkSubgradeTreat"
    ].map(t => getLookupList(t).then(list => [t, list] as const)))
      .then(results => {
        const map: Record<string, LookupItem[]> = {};
        results.forEach(([t, list]) => { map[t] = list; });
        setLookupOptions(map);
      });
  }, []);

  /* ---- PavementGroup helpers ---- */
  function addPavementGroup() {
    const g = emptyPavementGroup();
    setPavementGroups(prev => [...prev, g]);
    setExpandedGroups(prev => new Set([...prev, g.id]));
  }

  function deletePavementGroup(groupId: string) {
    setPavementGroups(prev => prev.filter(g => g.id !== groupId));
    setExpandedGroups(prev => { const n = new Set(prev); n.delete(groupId); return n; });
  }

  function updateGroup(groupId: string, changes: Partial<PavementGroup>) {
    setPavementGroups(prev => prev.map(g => g.id === groupId ? { ...g, ...changes } : g));
  }

  function toggleGroup(groupId: string) {
    setExpandedGroups(prev => {
      const n = new Set(prev);
      n.has(groupId) ? n.delete(groupId) : n.add(groupId);
      return n;
    });
  }

  /* ---- Slab helpers ---- */
  function addSlabRow(groupId: string) {
    setPavementGroups(prev =>
      prev.map(g => g.id !== groupId ? g : { ...g, slabRows: [...g.slabRows, emptySlabRow()] })
    );
  }

  function updateSlabRow(groupId: string, slabId: string, changes: Partial<SlabRow>) {
    setPavementGroups(prev =>
      prev.map(g => g.id !== groupId ? g : {
        ...g, slabRows: g.slabRows.map(s => s.id === slabId ? { ...s, ...changes } : s)
      })
    );
  }

  function deleteSlabRow(groupId: string, slabId: string) {
    setPavementGroups(prev =>
      prev.map(g => g.id !== groupId ? g : {
        ...g, slabRows: g.slabRows.filter(s => s.id !== slabId)
      })
    );
  }

  /* ---- Flat layer helpers ---- */
  const FLAT_LOOKUP: Record<string, string> = {
    base: "lkBaseType", subbase: "lkSubbaseType", subgrade: "lkSubgradeTreat"
  };

  function updateSubLayer(layerId: string, subId: string, changes: Partial<SubLayer>) {
    setLayers(prev => prev.map(l => l.id !== layerId ? l : {
      ...l, subLayers: l.subLayers.map(sub => sub.id === subId ? { ...sub, ...changes } : sub)
    }));
  }

  function addSubLayer(layerId: string) {
    setLayers(prev => prev.map(l => l.id !== layerId ? l : {
      ...l,
      subLayers: [...l.subLayers, {
        id: crypto.randomUUID(), name: "New Layer",
        actualThickness: null, thickness: 10, showThickness: false,
        types: [], color: l.color, value: null as any
      }]
    }));
  }

  function deleteSubLayer(layerId: string, subId: string) {
    setLayers(prev => prev.map(l => l.id !== layerId ? l : {
      ...l, subLayers: l.subLayers.filter(sub => sub.id !== subId)
    }));
  }

  /* ============================================================
     RENDER
  ============================================================ */
  return (
    <div className="flex-1 space-y-4">

      {/* Tabs */}
      <div className="flex border-b">
        {([
          ["pavement", "Pavement"],
          ["base",     "Base"],
          ["subbase",  "Subbase"],
          ["subgrade", "Subgrade"]
        ] as [TabKey, string][]).map(([key, label]) => (
          <button key={key} onClick={() => setActiveTab(key)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition
              ${activeTab === key
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-gray-500 hover:text-gray-700"}`}>
            {label}
          </button>
        ))}
      </div>

      {/* =====================================================
          PAVEMENT TAB
      ===================================================== */}
      {activeTab === "pavement" && (
        <div className="space-y-3">
          {pavementGroups.map((group, groupIndex) => {
            const isExpanded = expandedGroups.has(group.id);
            return (
              <div key={group.id} className="border rounded-md overflow-hidden shadow-sm">

                {/* Collapsible header */}
                <div
                  className="flex items-center justify-between px-3 py-2 bg-gray-100 cursor-pointer select-none"
                  onClick={() => toggleGroup(group.id)}
                >
                  <div className="flex items-center gap-2">
                    {isExpanded
                      ? <ChevronDown size={14} className="text-gray-500" />
                      : <ChevronRight size={14} className="text-gray-500" />}
                    <span className="text-sm font-semibold text-gray-700">
                      Pavement Layer {groupIndex + 1}
                    </span>
                    {group.pavType && (
                      <span className="text-xs text-gray-400">
                        — {group.pavType.label}
                      </span>
                    )}
                  </div>
                  <button
                    onClick={e => { e.stopPropagation(); deletePavementGroup(group.id); }}
                    className="text-gray-400 hover:text-red-500 transition"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                {isExpanded && (
                  <div className="p-4 space-y-5">

                    {/* 1. Pavement Type (no thickness input here) */}
                    <section className="space-y-2">
                      <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                        Pavement Type
                      </h4>
                      <SearchSelect
                        options={lookupOptions["lkPavementType"] ?? []}
                        isMulti={false}
                        value={group.pavType?.value ?? null}
                        onChange={id => {
                          const hit = lookupOptions["lkPavementType"]?.find(o => o.intId === id);
                          updateGroup(group.id, {
                            pavType: hit ? { value: hit.intId, label: hit.strName } : null
                          });
                        }}
                      />
                    </section>

                    <hr className="border-gray-200" />

                    {/* 2. Surface Texture (multi-type, no thickness) */}
                    <section className="space-y-2">
                      <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                        Surface Texture
                      </h4>
                      <SearchSelect
                        options={lookupOptions["lkSurfaceTexture"] ?? []}
                        isMulti={true}
                        value={group.surfaceTypes.map(t => t.value)}
                        onChange={ids =>
                          updateGroup(group.id, {
                            surfaceTypes: (ids as number[]).map(id => {
                              const hit = lookupOptions["lkSurfaceTexture"]?.find(o => o.intId === id);
                              return hit ? { value: hit.intId, label: hit.strName } : null;
                            }).filter(Boolean) as { value: number; label: string }[]
                          })
                        }
                      />
                    </section>

                    <hr className="border-gray-200" />

                    {/* 3. Slabs (each has types + thickness) */}
                    <section className="space-y-3">
                      <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                        Slabs
                      </h4>
                      {group.slabRows.map((slab, slabIndex) => (
                        <div key={slab.id} className="border rounded p-3 space-y-2 bg-gray-50">
                          <div className="flex justify-between items-center">
                            <span className="text-xs font-medium text-gray-600">
                              Slab Layer {slabIndex + 1}
                            </span>
                            <button
                              onClick={() => deleteSlabRow(group.id, slab.id)}
                              className="text-gray-400 hover:text-red-500 transition"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>

                          <SearchSelect
                            options={lookupOptions["lkSlab"] ?? []}
                            isMulti={true}
                            value={slab.types.map(t => t.value)}
                            onChange={ids =>
                              updateSlabRow(group.id, slab.id, {
                                types: (ids as number[]).map(id => {
                                  const hit = lookupOptions["lkSlab"]?.find(o => o.intId === id);
                                  return hit ? { value: hit.intId, label: hit.strName } : null;
                                }).filter(Boolean) as { value: number; label: string }[]
                              })
                            }
                          />

                          <div className="flex items-center gap-2">
                            <label className="text-sm text-gray-600">Thickness</label>
                            <input
                              type="number"
                              className="border px-2 py-1 w-24 rounded text-sm"
                              value={slab.actualThickness ?? ""}
                              placeholder="?"
                              onChange={e => {
                                const v = e.target.value;
                                updateSlabRow(group.id, slab.id, {
                                  actualThickness: v === "" ? null : +v,
                                  thickness:       v === "" ? slab.thickness : +v,
                                  showThickness:   v !== ""
                                });
                              }}
                            />
                            <span className="text-xs text-gray-500">in.</span>
                          </div>
                        </div>
                      ))}

                      <button
                        onClick={() => addSlabRow(group.id)}
                        className="flex items-center gap-1 text-xs text-blue-600 hover:underline"
                      >
                        <Plus size={12} /> Add slab layer
                      </button>
                    </section>

                  </div>
                )}
              </div>
            );
          })}

          <button
            onClick={addPavementGroup}
            className="flex items-center gap-1 text-sm text-blue-600 hover:underline pt-1"
          >
            <Plus size={14} /> Add pavement layer
          </button>
        </div>
      )}

      {/* =====================================================
          BASE / SUBBASE / SUBGRADE
      ===================================================== */}
      {activeTab !== "pavement" && (() => {
        const layer = layers.find(l => l.id === activeTab);
        const lookupKey = FLAT_LOOKUP[activeTab];
        if (!layer || !lookupKey) return null;

        return (
          <div className="border rounded p-4 space-y-4">
            <h3 className="font-semibold">{layer.name}</h3>

            {layer.subLayers.map(sub => (
              <div key={sub.id} className="border p-3 rounded space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Sub-layer</span>
                  <button onClick={() => deleteSubLayer(layer.id, sub.id)} className="text-gray-400 hover:text-red-600">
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
                        const hit = lookupOptions[lookupKey]?.find(o => o.intId === id);
                        return hit ? { value: hit.intId, label: hit.strName } : null;
                      }).filter(Boolean) as any
                    })
                  }
                />
                <div className="flex items-center gap-2">
                  <label className="text-sm">Thickness</label>
                  <input
                    type="number"
                    className="border px-2 py-1 w-24 rounded"
                    value={sub.actualThickness ?? ""}
                    placeholder="?"
                    onChange={e => {
                      const v = e.target.value;
                      updateSubLayer(layer.id, sub.id, {
                        actualThickness: v === "" ? null : +v,
                        thickness:       v === "" ? sub.thickness : +v,
                        showThickness:   v !== ""
                      });
                    }}
                  />
                  <span className="text-xs text-gray-500">in.</span>
                </div>
              </div>
            ))}

            <button onClick={() => addSubLayer(layer.id)} className="text-sm text-blue-600 hover:underline">
              + Add sub-layer
            </button>
          </div>
        );
      })()}

    </div>
  );
}