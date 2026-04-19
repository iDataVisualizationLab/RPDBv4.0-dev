'use client';

import React from "react";
import { PavementLayer } from "./types";
import { PavementGroup } from "./PavementControls";
import { SCALE } from "./config";

const SURFACE_LABEL_HEIGHT = 28;
const TEMP = 10;

interface Props {
  layers: PavementLayer[];
  pavementGroups: PavementGroup[];
  showPavementThickness?: boolean;
}

// Color palette per layer type
const LAYER_COLORS: Record<string, { bg: string; stripe: string; text: string; border: string }> = {
  slab: {
    bg: "linear-gradient(135deg, #1e6fba 0%, #2589d8 50%, #1a5fa0 100%)",
    stripe: "rgba(255,255,255,0.06)",
    text: "#ffffff",
    border: "rgba(255,255,255,0.15)",
  },
  base: {
    bg: "linear-gradient(135deg, #5a6e45 0%, #6d8754 50%, #4e5e3a 100%)",
    stripe: "rgba(255,255,255,0.05)",
    text: "#ffffff",
    border: "rgba(255,255,255,0.15)",
  },
  subbase: {
    bg: "linear-gradient(135deg, #8a7355 0%, #a68b65 50%, #7a6448 100%)",
    stripe: "rgba(255,255,255,0.05)",
    text: "#ffffff",
    border: "rgba(255,255,255,0.12)",
  },
  subgrade: {
    bg: "linear-gradient(135deg, #6b4f3a 0%, #82604a 50%, #5a4030 100%)",
    stripe: "rgba(255,255,255,0.04)",
    text: "#ffffff",
    border: "rgba(255,255,255,0.10)",
  },
};

const LAYER_COLOR_MAP: Record<string, keyof typeof LAYER_COLORS> = {
  base: "base",
  subbase: "subbase",
  subgrade: "subgrade",
};

export default function PavementVisualization({
  layers,
  pavementGroups,
  showPavementThickness = true,
}: Props) {
  interface VisRow {
    id: string;
    kind: "surface-label" | "slab" | "flat";
    label?: string;
    leftLabel?: string;
    thicknessLabel?: string;
    heightPx: number;
    colorKey?: keyof typeof LAYER_COLORS;
    groupId?: string;
  }

  const visRows: VisRow[] = [];

  pavementGroups.forEach((group) => {
    const surfLabel = group.surfaceTypes.map((t) => t.label).join(" + ") || "—";
    visRows.push({
      id: `${group.id}-surface`,
      kind: "surface-label",
      label: surfLabel,
      heightPx: SURFACE_LABEL_HEIGHT,
      groupId: group.id,
    });

    group.slabRows.forEach((slab) => {
      if (slab.types.length === 0) return;
      const slabH = slab.actualThickness ?? TEMP;
      visRows.push({
        id: `${group.id}-slab-${slab.id}`,
        kind: "slab",
        leftLabel: slab.types.map((t) => t.label).join(" + "),
        thicknessLabel: slab.showThickness ? `${slab.actualThickness} in.` : "? in.",
        heightPx: slabH * SCALE,
        colorKey: "slab",
        groupId: group.id,
      });
    });
  });

  layers
    .filter((l) => ["base", "subbase", "subgrade"].includes(l.id))
    .forEach((layer) => {
      layer.subLayers
        .filter((sub) => sub.types.length > 0)
        .forEach((sub) => {
          visRows.push({
            id: `flat-${sub.id}`,
            kind: "flat",
            leftLabel: sub.types.map((t) => t.label).join(" + "),
            thicknessLabel: sub.showThickness ? `${sub.actualThickness} in.` : "? in.",
            heightPx: sub.thickness * SCALE,
            colorKey: LAYER_COLOR_MAP[layer.id] ?? "base",
          });
        });
    });

  const totalCenterPx = visRows.reduce((s, r) => s + r.heightPx, 0);
  const containerPx = Math.max(totalCenterPx, 60);

  interface RightBlock {
    label: string;
    thicknessLabel: string;
    heightPx: number;
    colorKey: keyof typeof LAYER_COLORS;
  }
  const rightBlocks: RightBlock[] = [];

  pavementGroups.forEach((group) => {
    const groupRows = visRows.filter((r) => r.groupId === group.id);
    const h = groupRows.reduce((s, r) => s + r.heightPx, 0);
    if (h === 0) return;
    const slabTotal = group.slabRows
      .filter((s) => s.types.length > 0)
      .reduce((sum, s) => sum + (s.actualThickness ?? 0), 0);
    const allSlabsKnown = group.slabRows
      .filter((s) => s.types.length > 0)
      .every((s) => s.showThickness);
    rightBlocks.push({
      label: group.pavType ? `${group.pavType.label} Slab` : "Slab",
      thicknessLabel: allSlabsKnown && slabTotal > 0 ? `${slabTotal} in.` : "? in.",
      heightPx: h,
      colorKey: "slab",
    });
  });

  layers
    .filter((l) => ["base", "subbase", "subgrade"].includes(l.id))
    .forEach((layer) => {
      const h = layer.subLayers
        .filter((sub) => sub.types.length > 0)
        .reduce((s, sub) => s + sub.thickness * SCALE, 0);
      if (h === 0) return;
      const allKnown = layer.subLayers
        .filter((sub) => sub.types.length > 0)
        .every((s) => s.showThickness);
      const total = layer.subLayers
        .filter((sub) => sub.types.length > 0)
        .reduce((s, sub) => s + (sub.actualThickness ?? 0), 0);
      rightBlocks.push({
        label: layer.name,
        thicknessLabel: allKnown && total > 0 ? `${total} in.` : "? in.",
        heightPx: h,
        colorKey: LAYER_COLOR_MAP[layer.id] ?? "base",
      });
    });

  return (
    <div
      className="flex rounded-xl overflow-hidden text-xs shadow-lg border border-gray-200/80"
      style={{ minHeight: containerPx, fontFamily: "'DM Mono', 'Fira Mono', 'Courier New', monospace" }}
    >
      {/* ── CENTER ── */}
      <div className="flex-1 relative flex flex-col overflow-hidden">
        {visRows.map((row, idx) => {
          if (row.kind === "surface-label") {
            return (
              <div
                key={row.id}
                style={{
                  height: row.heightPx,
                  background: "linear-gradient(90deg, #f0f4f8 0%, #e8eef5 100%)",
                  borderBottom: "1px solid #d1dae6",
                  display: "flex",
                  alignItems: "center",
                  padding: "0 14px",
                  gap: 8,
                }}
              >
                {/* surface texture icon */}
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style={{ opacity: 0.5 }}>
                  <path d="M1 3h12M1 7h12M1 11h12" stroke="#4a6080" strokeWidth="1.5" strokeLinecap="round"/>
                </svg>
                <span style={{ color: "#4a6080", fontSize: 10, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase" }}>
                  {row.label}
                </span>
              </div>
            );
          }

          const colors = LAYER_COLORS[row.colorKey ?? "slab"];

          return (
            <div
              key={row.id}
              style={{
                height: row.heightPx,
                background: colors.bg,
                borderTop: `1px solid ${colors.border}`,
                position: "relative",
                overflow: "hidden",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "0 14px",
              }}
            >
              {/* subtle diagonal hatching overlay */}
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  backgroundImage: `repeating-linear-gradient(
                    -45deg,
                    ${colors.stripe} 0px,
                    ${colors.stripe} 1px,
                    transparent 1px,
                    transparent 10px
                  )`,
                  pointerEvents: "none",
                }}
              />

              {/* left: type label */}
              <span
                style={{
                  color: colors.text,
                  fontWeight: 600,
                  fontSize: 11,
                  letterSpacing: "0.04em",
                  position: "relative",
                  zIndex: 1,
                  textShadow: "0 1px 2px rgba(0,0,0,0.3)",
                  maxWidth: "60%",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {row.leftLabel}
              </span>

              {/* right: thickness badge */}
              <span
                style={{
                  background: "rgba(0,0,0,0.22)",
                  border: "1px solid rgba(255,255,255,0.2)",
                  color: "#fff",
                  borderRadius: 4,
                  padding: "2px 7px",
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: "0.06em",
                  position: "relative",
                  zIndex: 1,
                  flexShrink: 0,
                }}
              >
                {row.thicknessLabel}
              </span>
            </div>
          );
        })}
      </div>

      {/* ── RIGHT PANEL ── */}
      <div
        style={{
          width: 148,
          background: "#f7f9fc",
          borderLeft: "1px solid #d8e2ed",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {rightBlocks.map((block, i) => {
          const colors = LAYER_COLORS[block.colorKey];
          return (
            <div
              key={i}
              style={{
                height: block.heightPx,
                borderBottom: "1px solid #e0e8f0",
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "0 10px",
                flexShrink: 0,
              }}
            >
              {/* bracket indicator */}
              <div
                style={{
                  width: 10,
                  alignSelf: "stretch",
                  flexShrink: 0,
                  position: "relative",
                  margin: "6px 0",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    top: 0,
                    bottom: 0,
                    right: 0,
                    width: 2,
                    background: colors.bg,
                    borderRadius: 2,
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    top: 0,
                    right: 0,
                    width: 8,
                    height: 2,
                    background: colors.bg,
                    borderRadius: 2,
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    bottom: 0,
                    right: 0,
                    width: 8,
                    height: 2,
                    background: colors.bg,
                    borderRadius: 2,
                  }}
                />
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                <span
                  style={{
                    fontWeight: 700,
                    fontSize: 10,
                    color: "#2d4159",
                    letterSpacing: "0.04em",
                    lineHeight: 1.2,
                  }}
                >
                  {block.label}
                </span>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    color: "#4a7ab5",
                    letterSpacing: "0.02em",
                  }}
                >
                  {block.thicknessLabel}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}