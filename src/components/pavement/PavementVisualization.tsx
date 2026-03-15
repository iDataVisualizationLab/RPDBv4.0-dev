'use client';

import React from "react";
import { PavementLayer } from "./types";
import { SCALE } from "./config";

interface Props {
  layers: PavementLayer[];
  pavementTypes: { value: number; label: string }[];
  pavementThickness: number;
  showPavementThickness?: boolean;
}

export default function PavementVisualization({
  layers,
  pavementTypes,
  pavementThickness,
  showPavementThickness = true
}: Props) {

  /* ============================
     Helpers
  ============================ */

  function getLayerThickness(layer: PavementLayer) {
    return layer.subLayers
      .filter(sub => sub.types.length > 0)
      .reduce((sum, sub) => sum + sub.thickness, 0);
  }

  const totalLayerThickness = layers.reduce(
    (sum, layer) => sum + getLayerThickness(layer),
    0
  );

  // IMPORTANT: container height is NOT sum,
  // it is the max of pavement vs structural layers
  const containerHeightPx =
    Math.max(pavementThickness, totalLayerThickness) * SCALE;

  const pavementHeightPx = pavementThickness * SCALE;

  return (
    <div
      className="flex border rounded-md overflow-hidden"
      style={{ height: containerHeightPx }}
    >

      {/* ============================
         LEFT: Pavement Type (label only)
      ============================ */}
      <div className="w-48 border-r bg-gray-50 flex justify-end">
        <div
          style={{ height: pavementHeightPx }}
          className="flex items-center gap-2 px-2 border-b"
        >
          <div className="flex flex-col text-right">
            <span className="text-[11px] text-gray-500 uppercase tracking-wide">
              Pavement Type
            </span>

            <span className="text-sm font-bold text-gray-700 leading-tight">
              {pavementTypes.map(p => p.label).join(" + ")}
            </span>

            {/* <span className="text-[11px] text-gray-600">
              {showPavementThickness ? `${pavementThickness} in.` : '? in.'}
            </span> */}
          </div>

          {/* <div className="h-full w-3 border-l-2 border-t-2 border-b-2 border-gray-700" /> */}
        </div>
      </div>

      {/* ============================
         CENTER: Pavement + Layers
      ============================ */}
      <div className="w-64 relative">

        {/* ---- Pavement layer (gray, independent, behind) ---- */}
        <div
          className="absolute inset-x-0 top-0 bg-gray-300"
          style={{
            height: pavementHeightPx,
            zIndex: 0
          }}
        />

        {/* ---- Structural layers (on top) ---- */}
        <div className="relative z-10">
          {layers.map(layer => (
            <div key={layer.id}>
              {layer.subLayers
                .filter(sub => sub.types.length > 0)
                .map(sub => (
                  <div
                    key={sub.id}
                    style={{
                      height: sub.thickness * SCALE,
                      background: sub.color || layer.color
                    }}
                    className="flex flex-col items-center justify-center text-xs font-semibold border-t"
                  >
                    <div className="text-[10px]">
                      {sub.types.map(t => t.label).join(" + ")}
                    </div>

                    {sub.showThickness ? (
                      <div>{sub.actualThickness} in.</div>
                    ) : (
                      <div className="text-gray-400">? in.</div>
                    )}
                  </div>
                ))}
            </div>
          ))}
        </div>
      </div>

      {/* ============================
         RIGHT: Structural summaries ONLY
      ============================ */}
      <div className="w-40 border-l bg-gray-50">
        {layers.map(layer => {
          const h = getLayerThickness(layer);
          if (h === 0) return null;

          const allKnown = layer.subLayers.every(s => s.showThickness);

          return (
            <div
              key={layer.id}
              style={{ height: h * SCALE }}
              className="flex items-center gap-2 border-b px-2"
            >
              <div className="h-full w-3 border-r-2 border-t-2 border-b-2 border-gray-700" />

              <div className="flex flex-col leading-tight">
                <span className="text-sm font-bold">{layer.name}</span>
                <span className="text-xs text-gray-600">
                  {allKnown ? `${h} in.` : '? in.'}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
