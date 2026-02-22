"use client";
import React, { useMemo, useRef, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import type Map from "@arcgis/core/Map";
import type MapView from "@arcgis/core/views/MapView";
import { buildHighwaySearchSource, buildRefMarkerSearchSource } from "@/lib/map/searchSources";
import { createPMISLayer, createHighwayLayer, createRefLayer } from "@/lib/map/layers";
import type { ScoreType } from "@/lib/map/renderers";
import {
  drawHighlightedFeatures,
  setHighlightedFeatures,
  rebuildHighlightWithVisibility,
  setHighlightScoreType,
  HIGHLIGHT_CONFIG,
} from "@/lib/map/highlightUtils";
import { buildHighwayWhereClause as buildHighwayWhereClauseUtil } from "@/lib/map/highwayId";

const DynamicMapComponent = dynamic(() => import("./map"), { ssr: false });

type Preset = "pmis" | "sections";

type OverlayLayer = {
  layer: __esri.Layer;
  name: string;
  visible?: boolean;
  popupEnabled?: boolean;
  legendColor?: string;
  legendShape?: "line" | "dot" | "square";
  showInLegend?: boolean; // If false, hide from legend (default: true)
};

type Props = {
  preset: Preset;
  overlayLayers?: OverlayLayer[];
  onMapLoaded?: (map: Map, view: MapView) => void;
  onSelectResult?: (evt: any) => void;
  popupEnabled?: boolean;
  showLegend?: boolean;
  needCheckBox?: boolean;
  includeRefAndHighways?: boolean;
  /** Optional: map container height for the inner map component. Defaults to '93vh'. */
  mapHeight?: string | number;
  yearDropdown?: {
    selectedYear: number;
    years: number[];
    onYearChange: (year: number) => void;
  };
  onPmisVisibilityChange?: (visible: boolean) => void;
  /** Optional: draw thicker highlights for features within current extent on a target layer. */
  highlightByExtent?: {
    /** Layer identifier; falls back to title if not found. */
    targetLayerId?: string;
    /** Layer title; used if id not provided/found. Defaults to "PMIS Data". */
    targetLayerTitle?: string;
    /** An ArcGIS SQL where clause to further constrain highlighted features (e.g., selected highway + county). */
    where?: string;
    /** Styling */
    widths?: { outline?: number; glow?: number; main?: number };
  };
  scoreType?: ScoreType;
  onScoreTypeChange?: (scoreType: ScoreType) => void;
  /** Optional: highway filter type (default: 'ih-us') */
  highwayFilter?: 'all' | 'ih' | 'ih-us' | 'ih-us-sh' | 'major';
  onHighwayFilterChange?: (filter: 'all' | 'ih' | 'ih-us' | 'ih-us-sh' | 'major') => void;
};

const MapShell: React.FC<Props> = ({
  preset,
  overlayLayers = [],
  onMapLoaded,
  onSelectResult,
  popupEnabled = true,
  showLegend = true,
  needCheckBox = true,
  includeRefAndHighways = true,
  mapHeight,
  yearDropdown,
  onPmisVisibilityChange,
  highlightByExtent,
  scoreType,
  onScoreTypeChange,
  highwayFilter: externalHighwayFilter,
  onHighwayFilterChange: externalOnHighwayFilterChange,
}) => {
  // State for highway filter (default: 'ih-us')
  const [internalHighwayFilter, setInternalHighwayFilter] = useState<'all' | 'ih' | 'ih-us' | 'ih-us-sh' | 'major'>('ih-us');

  // Use external filter if provided, otherwise use internal state
  const highwayFilter = externalHighwayFilter ?? internalHighwayFilter;
  const onHighwayFilterChange = externalOnHighwayFilterChange ?? setInternalHighwayFilter;

  // Ref to store the view for highlighting
  const viewRef = useRef<MapView | null>(null);
  // Ref to store highlight config - stores raw highway/county for re-querying on year change
  const highlightConfigRef = useRef<{
    targetLayerId?: string;
    where?: string;        // Pre-built WHERE clause (for extent-based)
    highway?: string;      // Raw highway name (for search-based)
    county?: string;       // Raw county name (for search-based)
    useExtent?: boolean;
  } | null>(null);

  // Unified function to find the currently visible PMIS layer (avoids stale closures)
  const findVisiblePMISLayer = (view: MapView, targetLayerId?: string): any => {
    if (!view?.map) return null;
    const all = view.map.allLayers.toArray() as any[];

    // First priority: find any visible year-specific layer (pmis-geojson-YYYY)
    const visibleYearLayer = all.find((l) =>
      l.id?.match(/pmis-geojson-\d{4}/) && l.visible && l.opacity > 0
    );
    if (visibleYearLayer) {
      console.log('✅ Found visible year layer:', visibleYearLayer.id);
      return visibleYearLayer;
    }

    // Second priority: try the target layer ID directly
    if (targetLayerId) {
      const byId = view.map.findLayerById(targetLayerId) as any;
      if (byId && byId.visible) {
        console.log('✅ Found target layer by ID:', targetLayerId);
        return byId;
      }
    }

    // Third priority: find by title "PMIS Data"
    const byTitle = all.find((l) => l.title === "PMIS Data" && l.visible) as any;
    if (byTitle) {
      console.log('✅ Found target layer by title: PMIS Data');
      return byTitle;
    }

    console.warn('❌ No visible PMIS layer found');
    console.log('Available layers:', all.map(l => ({ id: l.id, title: l.title, visible: l.visible })));
    return null;
  };

  // Build WHERE clause with format variations — delegates to shared utility
  const buildHighwayWhereClause = (highway: string, county?: string): string =>
    buildHighwayWhereClauseUtil(highway, { county });


  // Unified highlight function - queries and highlights features on the visible PMIS layer
  // Uses the SAME logic as MapModal for format variations and fuzzy matching
  const highlightFeatures = async (
    view: MapView,
    options: {
      where?: string;        // Pre-built WHERE clause (for extent-based highlights)
      highway?: string;      // Raw highway name (for search-based highlights)
      county?: string;       // Raw county name
      targetLayerId?: string;
      useExtent?: boolean;
    }
  ): Promise<void> => {
    const { where, highway, county, targetLayerId, useExtent = true } = options;

    const layer = findVisiblePMISLayer(view, targetLayerId);
    if (!layer) {
      console.error('❌ No target layer found, cannot highlight');
      return;
    }

    // Wait for layer to be ready
    if (layer.loadStatus !== "loaded") {
      await layer.when();
    }

    try {
      const q = layer.createQuery();
      if (useExtent) {
        q.geometry = view.extent as any;
        q.spatialRelationship = "intersects";
      }
      q.returnGeometry = true;
      q.outFields = ["TX_CONDITION_SCORE", "TX_SIGNED_HIGHWAY_RDBD_ID", "COUNTY", "TX_LENGTH"];

      // Build WHERE clause - either use pre-built or build from highway/county
      let whereClause = where;
      if (!whereClause && highway) {
        whereClause = buildHighwayWhereClause(highway, county);
      }
      if (whereClause) {
        q.where = whereClause;
        console.log('🔍 Query WHERE clause:', whereClause);
      }

      let { features } = await layer.queryFeatures(q);
      console.log(`✅ Query returned ${features.length} features`);

      // Use shared highlight utility
      setHighlightedFeatures(view, features, HIGHLIGHT_CONFIG.layerId);
      drawHighlightedFeatures(view, features, undefined, HIGHLIGHT_CONFIG.layerId);
    } catch (err) {
      console.error("Error highlighting features:", err);
    }
  };

  // Watch for year changes and update highlights (for both extent-based and search-based)
  useEffect(() => {
    const config = highlightConfigRef.current;
    const hasHighlight = config?.where || config?.highway;
    if (yearDropdown && viewRef.current && hasHighlight) {
      console.log('📅 Year changed to:', yearDropdown.selectedYear, '- re-highlighting');
      // Add a delay to ensure the year layer has fully transitioned
      // The year transition animation takes 1200ms, so wait a bit longer
      const timeoutId = setTimeout(() => {
        if (viewRef.current && highlightConfigRef.current) {
          highlightFeatures(viewRef.current, {
            where: highlightConfigRef.current.where,
            highway: highlightConfigRef.current.highway,
            county: highlightConfigRef.current.county,
            targetLayerId: highlightConfigRef.current.targetLayerId,
            useExtent: highlightConfigRef.current.useExtent ?? true,
          });
        }
      }, 1400); // 1400ms to allow 1200ms transition + buffer
      return () => clearTimeout(timeoutId);
    }
  }, [yearDropdown?.selectedYear]);

  const baseLayers = useMemo(() => {
    if (preset === "pmis") {
      // Ensure PMIS draws on top by listing it last (ArcGIS draws last-added layers on top)
      return [
        { layer: createHighwayLayer(), name: "Highways", visible: false, popupEnabled: true, legendColor: "black", legendShape: "line" as const },
        { layer: createRefLayer(), name: "Reference Markers", visible: false, popupEnabled: true, legendColor: "black", legendShape: "dot" as const },
        { layer: createPMISLayer(), name: "PMIS Condition Scores", visible: true, popupEnabled: true, legendColor: "green", legendShape: "line" as const },
      ];
    }
    // sections preset: optionally include reference/highway helpers
    return includeRefAndHighways
      ? [
          { layer: createRefLayer(), name: "Reference Markers", visible: false, popupEnabled: true, legendColor: "black", legendShape: "dot" as const },
          { layer: createHighwayLayer(), name: "Highways", visible: false, popupEnabled: true, legendColor: "black", legendShape: "line" as const },
        ]
      : [];
  }, [preset]);

  const mapProps: any = {
    layers: [...baseLayers, ...overlayLayers],
    height: mapHeight,
    searchSources: [
      // Match Home page behavior: do not draw client-side highlight line for search results
      buildHighwaySearchSource({ resultSymbol: { type: "simple-line", color: [0,0,0,0], width: "0px" } }) as unknown as __esri.LayerSearchSource,
      buildRefMarkerSearchSource() as unknown as __esri.LayerSearchSource,
    ],
    popupEnabled,
    showLegend,
    needCheckBox,
    onMapLoaded: (map: Map, view: MapView) => {
      // Store view ref for later use
      viewRef.current = view;

      // Setup highlight behavior if requested
      if (highlightByExtent) {
        console.log('🎯 MapShell: Setting up highlightByExtent', highlightByExtent);
        const { targetLayerId, where } = highlightByExtent;

        // Store config in ref for use in year change handler and search
        highlightConfigRef.current = { targetLayerId, where };

        // Watch pan/zoom end - use unified highlight function
        const watchHandle = view.watch("stationary", (s: boolean) => {
          if (s) {
            highlightFeatures(view, {
              where: highlightConfigRef.current?.where,
              targetLayerId: highlightConfigRef.current?.targetLayerId,
              useExtent: true,
            });
          }
        });
        void watchHandle;

        // Initial draw - wait longer for layers to load (especially large GeoJSON files)
        setTimeout(() => {
          highlightFeatures(view, {
            where: highlightConfigRef.current?.where,
            targetLayerId: highlightConfigRef.current?.targetLayerId,
            useExtent: true,
          });
        }, 2000);
      }

      // Register handler for visibleCategories changes (using array to support multiple listeners)
      const handleVisibilityChange = (visibleCategories: Set<string>, currentScoreType: string) => {
        // Guard: only process if this instance has a valid view
        if (!viewRef.current || !viewRef.current.map) return;

        // Update the global score type and rebuild highlights with the correct categories
        setHighlightScoreType(currentScoreType as ScoreType);
        rebuildHighlightWithVisibility(visibleCategories, currentScoreType as ScoreType);
      };
      // Add to handlers array (create if doesn't exist)
      if (!(window as any).__visibleCategoriesHandlers) {
        (window as any).__visibleCategoriesHandlers = [];
      }
      (window as any).__visibleCategoriesHandlers.push(handleVisibilityChange);
      // Store reference for cleanup
      (viewRef.current as any).__visibilityHandler = handleVisibilityChange;

      // Call through to consumer
      onMapLoaded?.(map, view);
    },
    onSelectResult: (evt: any) => {
      // When a highway search result is selected, highlight the PMIS segments using unified function
      try {
        const sourceName = evt?.source?.name || evt?.result?.source?.name;
        const isHighwaySource = sourceName === 'Highways' || evt?.sourceIndex === 0;
        if (isHighwaySource && viewRef.current) {
          const attrs = evt?.result?.feature?.attributes || {};
          const rteCnty: string = evt?.result?.name || attrs.RTE_CNTY || '';
          const parts = String(rteCnty).trim().split(/\s+/);
          const highway = (parts[0] || '').toUpperCase();
          // Prioritize CNTY_NM attribute (more reliable) over parsing from RTE_CNTY
          const parsedCounty = parts.slice(1).join(' ');
          const county = attrs.CNTY_NM || parsedCounty || '';
          if (highway) {
            console.log('🔍 Search result highlight:', highway, county || '', '(CNTY_NM:', attrs.CNTY_NM, ', parsed:', parsedCounty, ')');

            // Store raw highway/county so year changes can re-run with same params
            highlightConfigRef.current = {
              highway,
              county: county || undefined,
              useExtent: false,
            };

            // Use unified highlight function (same as MapModal - with format variations & fuzzy matching)
            highlightFeatures(viewRef.current, {
              highway,
              county: county || undefined,
              useExtent: false,
            });
          }
        }
      } catch (e) {
        console.warn('Error highlighting search result:', e);
      }
      // Pass through to consumer
      onSelectResult?.(evt);
    },
    yearDropdown,
    onPmisVisibilityChange,
    scoreType,
    onScoreTypeChange,
    highwayFilter,
    onHighwayFilterChange,
    // Provide consistent initial view behavior
    // map.tsx handles popup docking/options; we stick to defaults here
  };

  return <DynamicMapComponent {...mapProps} />;
};

export default MapShell;
