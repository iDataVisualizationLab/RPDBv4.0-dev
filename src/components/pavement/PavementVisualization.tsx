'use client';

import React from "react";
import { PavementLayer } from "./types";
import { PavementGroup } from "./PavementControls";
import { SCALE } from "./config";

const SURFACE_LABEL_HEIGHT = 20; // px — surface texture is just a text label row
const TEMP = 10;

interface Props {
  layers: PavementLayer[];
  pavementGroups: PavementGroup[];
  showPavementThickness?: boolean;
}

export default function PavementVisualization({
  layers,
  pavementGroups,
  showPavementThickness = true
}: Props) {

  interface VisRow {
    id: string;
    kind: "surface-label" | "slab" | "flat";
    label?: string;        // surface-label: texture names
    leftLabel?: string;    // slab/flat: type name
    thicknessLabel?: string;
    heightPx: number;
    color?: string;
    groupId?: string;      // for right panel grouping
  }

  const visRows: VisRow[] = [];

  pavementGroups.forEach((group) => {
    // Surface texture — label row only, no color, no thickness
    const surfLabel = group.surfaceTypes.map(t => t.label).join(" + ") || "—";
    visRows.push({
      id:       `${group.id}-surface`,
      kind:     "surface-label",
      label:    surfLabel,
      heightPx: SURFACE_LABEL_HEIGHT,
      groupId:  group.id
    });

    // Slab rows — colored block, centered text + thickness
    group.slabRows.forEach((slab, si) => {
      if (slab.types.length === 0) return;
      const slabH = slab.actualThickness ?? TEMP;
      visRows.push({
        id:             `${group.id}-slab-${slab.id}`,
        kind:           "slab",
        leftLabel:      slab.types.map(t => t.label).join(" + "),
        thicknessLabel: slab.showThickness ? `${slab.actualThickness} in.` : "? in.",
        heightPx:       slabH * SCALE,
        color:          "#1da1f2",
        groupId:        group.id
      });
    });
  });

  // Flat layers (base / subbase / subgrade)
  layers
    .filter(l => ["base", "subbase", "subgrade"].includes(l.id))
    .forEach(layer => {
      layer.subLayers
        .filter(sub => sub.types.length > 0)
        .forEach(sub => {
          visRows.push({
            id:             `flat-${sub.id}`,
            kind:           "flat",
            leftLabel:      sub.types.map(t => t.label).join(" + "),
            thicknessLabel: sub.showThickness ? `${sub.actualThickness} in.` : "? in.",
            heightPx:       sub.thickness * SCALE,
            color:          layer.color
          });
        });
    });

  const totalCenterPx = visRows.reduce((s, r) => s + r.heightPx, 0);
  const containerPx   = Math.max(totalCenterPx, 40);

  // RIGHT blocks — one per pave group (slab rows only, no surface)
  interface RightBlock {
    label: string;
    thicknessLabel: string;
    heightPx: number;
  }
  const rightBlocks: RightBlock[] = [];

  pavementGroups.forEach(group => {
    const groupRows = visRows.filter(r => r.groupId === group.id);
    const h = groupRows.reduce((s, r) => s + r.heightPx, 0);
    if (h === 0) return;

    const slabTotal = group.slabRows
      .filter(s => s.types.length > 0)
      .reduce((sum, s) => sum + (s.actualThickness ?? 0), 0);
    const allSlabsKnown = group.slabRows
      .filter(s => s.types.length > 0)
      .every(s => s.showThickness);

    rightBlocks.push({
      label:          group.pavType ? `${group.pavType.label} Slab` : "Slab",
      thicknessLabel: allSlabsKnown && slabTotal > 0 ? `${slabTotal} in.` : "? in.",
      heightPx:       h
    });
  });

  layers
    .filter(l => ["base", "subbase", "subgrade"].includes(l.id))
    .forEach(layer => {
      const h = layer.subLayers
        .filter(sub => sub.types.length > 0)
        .reduce((s, sub) => s + sub.thickness * SCALE, 0);
      if (h === 0) return;
      const allKnown = layer.subLayers.filter(sub => sub.types.length > 0).every(s => s.showThickness);
      const total    = layer.subLayers.filter(sub => sub.types.length > 0).reduce((s, sub) => s + (sub.actualThickness ?? 0), 0);
      rightBlocks.push({
        label:          layer.name,
        thicknessLabel: allKnown && total > 0 ? `${total} in.` : "? in.",
        heightPx:       h
      });
    });

  return (
    <div
      className="flex border rounded-md overflow-hidden text-xs"
      style={{ minHeight: containerPx }}
    >

      {/* ---- CENTER ---- */}
      <div className="flex-1 relative flex flex-col">
        <div className="relative z-10 flex flex-col">
          {visRows.map(row => {

            // Surface texture — plain label row, no background color
            if (row.kind === "surface-label") {
              return (
                <div
                  key={row.id}
                  style={{ height: row.heightPx, lineHeight: `${row.heightPx}px` }}
                  className="px-3 text-[11px] text-gray-600 font-medium bg-gray-50 border-t border-gray-200"
                >
                  {row.label}
                </div>
              );
            }

            // Slab / flat — colored block, type centered, thickness on right
            return (
              <div
                key={row.id}
                style={{ height: row.heightPx, background: row.color }}
                className="flex items-center justify-between px-3 border-t border-white/20 font-semibold text-white"
              >
                <span className="truncate">{row.leftLabel}</span>
                <span className="text-[10px] ml-2 shrink-0 opacity-90">
                  {row.thicknessLabel}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* ---- RIGHT: pav Slab / layer name + thickness ---- */}
      <div className="w-36 border-l bg-gray-50 flex flex-col">
        {rightBlocks.map((block, i) => (
          <div
            key={i}
            style={{ height: block.heightPx }}
            className="flex items-center gap-2 border-b px-2 shrink-0"
          >
            <div className="h-full w-3 border-r-2 border-t-2 border-b-2 border-gray-400 shrink-0" />
            <div className="flex flex-col leading-tight">
              <span className="font-bold text-[11px] text-gray-700">{block.label}</span>
              <span className="text-gray-500 text-[10px]">{block.thicknessLabel}</span>
            </div>
          </div>
        ))}
      </div>

    </div>
  );
}