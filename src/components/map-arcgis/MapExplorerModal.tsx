"use client";

import React, { ReactNode, useEffect, useMemo, useState } from "react";
import { X as CloseIcon, Map as MapIcon } from "lucide-react";
import MapShell from "@/components/map-arcgis/MapShell";

type ShellProps = React.ComponentProps<typeof MapShell>;

interface MapExplorerModalProps extends Omit<ShellProps, "mapHeight"> {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  /** Render inline (no modal chrome) so it can be used for full-page maps */
  inline?: boolean;
}

const MapExplorerModal: React.FC<MapExplorerModalProps> = ({
  open,
  onClose,
  title = "Map Explorer",
  overlayLayers = [],
  yearDropdown: externalYearDropdown,
  inline = false,
  ...mapProps
}) => {
  // Extract initial year from layer URLs if available
  const extractYearFromLayers = useMemo(() => {
    for (const layer of overlayLayers) {
      if (layer.layer && "url" in layer.layer) {
        const url = (layer.layer as any).url || "";
        const match = url.match(/pmis_lines_(\d{4})\.geojson/i);
        if (match) {
          const year = parseInt(match[1], 10);
          if (year >= 1996 && year <= 2024) {
            return year;
          }
        }
      }
    }
    return null;
  }, [overlayLayers]);

  // Internal year state - use external if provided, otherwise manage internally
  // Initialize from layer URL if available, otherwise default to 2022
  const [internalYear, setInternalYear] = useState<number>(extractYearFromLayers || 2024);
  
  // Update internal year when layer URLs change
  useEffect(() => {
    if (extractYearFromLayers && !externalYearDropdown) {
      setInternalYear(extractYearFromLayers);
    }
  }, [extractYearFromLayers, externalYearDropdown]);
  
  // Detect if any overlay layer is a PMIS layer that supports year selection
  const hasPmisLayer = useMemo(() => {
    return overlayLayers.some((layer) => {
      const layerName = layer.name?.toLowerCase() || "";
      const isPmisName = layerName.includes("pmis") || layerName.includes("pmis data");
      
      // Check if layer URL matches year pattern
      if (layer.layer && "url" in layer.layer) {
        const url = (layer.layer as any).url || "";
        const hasYearPattern = /pmis_lines_\d{4}\.geojson/i.test(url) || 
                               /results_dfo_highway\/pmis_lines_\d{4}\.geojson/i.test(url);
        return isPmisName || hasYearPattern;
      }
      
      return isPmisName;
    });
  }, [overlayLayers]);

  // Generate years list (1996-2024, newest first)
  const years = useMemo(() => {
    const ys: number[] = [];
    for (let y = 1996; y <= 2024; y++) ys.push(y);
    return ys.reverse();
  }, []);

  // Use external yearDropdown if provided, otherwise use internal state
  const yearDropdown = useMemo(() => {
    if (externalYearDropdown) {
      return externalYearDropdown;
    }
    
    if (hasPmisLayer) {
      return {
        selectedYear: internalYear,
        years,
        onYearChange: setInternalYear,
      };
    }
    
    return undefined;
  }, [externalYearDropdown, hasPmisLayer, internalYear, years]);

  // Update layer URLs when year changes (if using internal year state)
  useEffect(() => {
    if (!open || !hasPmisLayer || externalYearDropdown) return; // Skip if external yearDropdown is provided
    
    // This effect will be handled by the map component's year dropdown change handler
    // The layer URL update happens in map.tsx when yearSelect changes
  }, [open, hasPmisLayer, externalYearDropdown, internalYear]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && open) onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  if (inline) {
    return (
      <div className="w-full h-full">
        <MapShell
          {...mapProps}
          overlayLayers={overlayLayers}
          yearDropdown={yearDropdown}
          showLegend={mapProps.showLegend ?? true}
          mapHeight="93vh"
        />
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative pointer-events-auto bg-white w-[min(96vw,1200px)] h-[min(92vh,840px)] rounded-xl shadow-2xl border border-gray-200 flex flex-col z-[201] overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-[rgb(15,40,70)] to-[rgb(25,55,90)] text-white">
          <div className="flex items-center gap-3">
            <div className="w-6 h-6 text-[rgb(241,246,247)] flex items-center justify-center">
              <MapIcon className="w-5 h-5" />
            </div>
            <h2 className="text-base font-semibold leading-tight">{title}</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-blue-300"
            aria-label="Close"
            title="Close"
          >
            <CloseIcon className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 relative">
          <MapShell
            {...mapProps}
            overlayLayers={overlayLayers}
            yearDropdown={yearDropdown}
            showLegend={mapProps.showLegend ?? true}
            mapHeight="100%"
          />
        </div>
      </div>
    </div>
  );
};

export default MapExplorerModal;

