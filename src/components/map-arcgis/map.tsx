'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import Map from '@arcgis/core/Map';
import MapView from '@arcgis/core/views/MapView';
import esriConfig from '@arcgis/core/config';
import Search from '@arcgis/core/widgets/Search';
import VectorTileLayer from '@arcgis/core/layers/VectorTileLayer';
import FeatureLayer from '@arcgis/core/layers/FeatureLayer';
import GeoJSONLayer from '@arcgis/core/layers/GeoJSONLayer';
import TileLayer from '@arcgis/core/layers/TileLayer';
import { useSectionModal } from "@/context/SectionContext";
import { usePathname } from 'next/navigation';
import GraphicsLayer from '@arcgis/core/layers/GraphicsLayer';
import Basemap from '@arcgis/core/Basemap';
import Graphic from '@arcgis/core/Graphic';
import Point from '@arcgis/core/geometry/Point';
// import '@arcgis/core/assets/esri/themes/dark/main.css'; // Default dark theme
import '@arcgis/core/assets/esri/themes/light/main.css'; // Light theme (will be conditionally loaded)
import { Feature, GeoJsonProperties, Geometry } from 'geojson';
// Removed the conflicting import
import * as reactiveUtils from '@arcgis/core/core/reactiveUtils';
import CircleSymbol from "@arcgis/core/symbols/SimpleMarkerSymbol";
esriConfig.apiKey = 'AAPKdec314cf645a408e8d7fefaad73d1b04D_VHPN-eK0x0Mqx9tLkfn-4f0Hb3BJBNfuzVUvqkNkTdkmZfB_vmkJUcqrSkdNE_';
import { useMap } from "@/context/MapContext";
import { set } from 'lodash';
import { startPulsingHighlight, stopPulsingHighlight } from "@/lib/map/highlightPulse";
import { createYearLayerManager } from "@/lib/map/yearLayerTransition";
import type { YearLayerManager } from "@/lib/map/yearLayerTransition";
import { getRendererForScoreType, getLegendInfo, getScoreTypeLabel, getCategoryFromLabel, getCategoriesForScoreType, type ScoreType } from "@/lib/map/renderers";
import Polyline from '@arcgis/core/geometry/Polyline';
import { displayFeatOnZoom, retrieveFeatureLayer } from './libs';

interface MapComponentProps {
  layers: Array<{
    layer: __esri.Layer;
    name: string;
    visible: boolean;
    popupEnabled?: boolean;  // Add this property
    legendColor?: string; // Optional color for legend symbol
    legendShape?: 'dot' | 'square' | 'line'; // Optional shape for legend symbol
    showInLegend?: boolean; // If false, hide from legend (default: true)
  }>;
  /** Optional: override map container height. Defaults to '93vh'. */
  height?: string | number;
  yearDropdown?: {
    selectedYear: number;
    years: number[];
    onYearChange: (year: number) => void;
  };
  onPmisVisibilityChange?: (visible: boolean) => void;
  uiControls?: Array<{
    key: string;
    control: HTMLElement;
  }>;
  searchSources?: __esri.SearchSource[];
  newBaseMapUrl?: string;
  theme?: 'light' | 'dark';
  showLegend?: boolean;
  needCheckBox?: boolean;
  showTable?: boolean;
  goToPoint?: { x: number; y: number; color: string; layerName: string };
  onMapLoaded?: (map: __esri.Map, view: __esri.MapView) => void;
  popupEnabled?: boolean;  // Add this property
  popupOptions?: {         // Add this property
    dockEnabled?: boolean;
    dockOptions?: {
      buttonEnabled?: boolean;
      breakpoint?: boolean;
      position?: string;
    };
  };
  visiblePointCount?: number;
  totalPointCount?: number;
  // Optional callbacks for search widget events
  onSearchComplete?: (e: any) => void;
  onSelectResult?: (e: any) => void;
  // Score type selection
  scoreType?: ScoreType;
  onScoreTypeChange?: (scoreType: ScoreType) => void;
  // Highway filter selection
  highwayFilter?: 'all' | 'ih' | 'ih-us' | 'ih-us-sh' | 'major';
  onHighwayFilterChange?: (filter: 'all' | 'ih' | 'ih-us' | 'ih-us-sh' | 'major') => void;
}

const MapComponent: React.FC<MapComponentProps> = ({
  layers,
  height,
  yearDropdown,
  onPmisVisibilityChange,
  uiControls,
  searchSources,
  newBaseMapUrl,
  theme,
  showLegend,
  showTable,
  goToPoint,
  onMapLoaded,
  popupEnabled,
  popupOptions,
  visiblePointCount,
  totalPointCount,
  needCheckBox,
  onSearchComplete,
  onSelectResult,
  scoreType = 'condition',
  onScoreTypeChange,
  highwayFilter = 'ih-us',
  onHighwayFilterChange,
}) => {
  const { basemapUrl, mapOpacity } = useMap();
  const mapRef = useRef<HTMLDivElement>(null);
  const { data, setSelectedPointId, selectedPointId } = useSectionModal();
  const [mapView, setMapView] = useState<__esri.MapView | null>(null);
  const graphicsLayerRef = useRef<__esri.GraphicsLayer | null>(null);
  const pulseLayerRef = useRef<__esri.GraphicsLayer | null>(null);
  const yearLayerManagerRef = useRef<YearLayerManager | null>(null);
  const pmisLayerRef = useRef<__esri.GeoJSONLayer | null>(null);
  const pathname = usePathname();
  const stationCountInfoRef = useRef<string>('');
  const referenceMarkerCountRef = useRef<string>('');
  const referenceMarkerLayerRef = useRef<__esri.FeatureLayer | null>(null);

  // State to track which PMIS categories are visible (all enabled by default)
  const [visibleCategories, setVisibleCategories] = useState<Set<string>>(
    () => new Set(getCategoriesForScoreType(scoreType))
  );

  // Ref to store the visible categories for use in DOM event handlers
  const visibleCategoriesRef = useRef<Set<string>>(visibleCategories);

  useEffect(() => {
    let view: MapView;
    let cleanupResize: (() => void) | null = null;
    let resizeTimeout: NodeJS.Timeout | null = null;
    const map = new Map({
      basemap: {
        baseLayers: [
          new VectorTileLayer({
            url: newBaseMapUrl || basemapUrl,
            opacity: mapOpacity / 100 // Convert percentage to decimal
          })
        ]
      }
    });

    // Create graphics layers: one for static markers; one for pulsing highlight
    const graphicsLayer = new GraphicsLayer({ listMode: "hide" });
    map.add(graphicsLayer);
    graphicsLayerRef.current = graphicsLayer;

    const pulseLayer = new GraphicsLayer({ listMode: "hide", title: "Highlights" });
    map.add(pulseLayer);
    pulseLayerRef.current = pulseLayer;

    // Initialize MapView
    if (mapRef.current) {
      view = new MapView({
        container: mapRef.current,
        map: map,
        center: [-99.1332, 31.9686], // Example coordinates (Texas)
        zoom: 6,
        highlightOptions: {
          color: [0, 0, 0, 1], // Black color for highlight border
          haloColor: [0, 0, 0, 1], // Black halo
          haloOpacity: 1,
          fillOpacity: 0.25
        },
        popup: {
          dockEnabled: false,
          dockOptions: {
            buttonEnabled: true,
            breakpoint: false,
            position: "top-right"
          },
          autoCloseEnabled: false
        }
      });
      const zoomCoordsDiv = document.createElement("div");
      zoomCoordsDiv.style.position = "absolute";
      zoomCoordsDiv.style.bottom = "20px";
      zoomCoordsDiv.style.left = "10px";
      zoomCoordsDiv.style.backgroundColor = "rgba(0, 0, 0, 0.7)";
      zoomCoordsDiv.style.color = "white";
      zoomCoordsDiv.style.padding = "5px";
      zoomCoordsDiv.style.borderRadius = "5px";
      zoomCoordsDiv.id = "zoom-coords-display"; // Add ID for later reference

      // Initialize with station count if available
      if (visiblePointCount !== undefined && totalPointCount) {
        const percentage = ((visiblePointCount / totalPointCount) * 100).toFixed(1);
        stationCountInfoRef.current = `Stations: ${visiblePointCount.toLocaleString()}/${totalPointCount.toLocaleString()} (${percentage}%)`;
        zoomCoordsDiv.innerText = `Zoom: ${view.zoom.toFixed(2)}, Coords: --, -- | ${stationCountInfoRef.current}`;
      } else {
        zoomCoordsDiv.innerText = `Zoom: ${view.zoom.toFixed(2)}, Coords: --, --`;
      }

      if (uiControls) {
        Object.entries(uiControls).forEach(([key, control]) => {
          // Ensure control is an HTMLElement before adding it
          if (control instanceof HTMLElement) {
            view.ui.add(control, key);
          }
        });
      }
      // Append the zoom level div to the view's container
      view.ui.add(zoomCoordsDiv, "manual");
      // Function to update the zoom-coords display
      const updateZoomCoordsDisplay = (coordsText?: string) => {
        const coordPart = coordsText || `Zoom: ${view.zoom.toFixed(2)}, Coords: --, --`;
        const parts = [coordPart];

        if (stationCountInfoRef.current) {
          parts.push(stationCountInfoRef.current);
        }
        if (referenceMarkerCountRef.current) {
          parts.push(referenceMarkerCountRef.current);
        }

        zoomCoordsDiv.innerText = parts.join(' | ');
      };

      // Function to update reference marker count
      const updateReferenceMarkerCount = (zoom: number) => {
        if (!referenceMarkerLayerRef.current || !referenceMarkerLayerRef.current.visible) {
          referenceMarkerCountRef.current = '';
          updateZoomCoordsDisplay();
          return;
        }

        const zoomLevel = Math.floor(zoom);
        let whereClause = "1=1";

        if (zoomLevel < 12) {
          const divisor = Math.pow(2, 12 - zoomLevel);
          whereClause = `MOD(MRKR_NBR, ${divisor}) = 0`;
        }

        referenceMarkerLayerRef.current.queryFeatureCount({ where: whereClause })
          .then(count => {
            referenceMarkerCountRef.current = `Ref Markers: ${count.toLocaleString()}`;
            updateZoomCoordsDisplay();
          })
          .catch(error => {
            console.error("Error querying reference marker count:", error);
            referenceMarkerCountRef.current = '';
            updateZoomCoordsDisplay();
          });
      };

      // Update zoom level on zoom change
      view.watch('zoom', (zoom) => {
        const coordPart = `Zoom: ${zoom.toFixed(2)}, Coords: --, --`;
        updateZoomCoordsDisplay(coordPart);
        updateReferenceMarkerCount(zoom);
      });



      view.when(() => {
        // console.log("Map is ready, adding layers...");
        // Add non-PMIS layers first so PMIS can be drawn above
        const pmisNames = new Set(["PMIS Data", "PMIS Condition Scores"]);
        const nonPMIS = layers.filter(l => !pmisNames.has(l.name));
        const pmisOnly = layers.filter(l => pmisNames.has(l.name));

        nonPMIS.forEach(({ layer, visible, popupEnabled }) => {
          if (layer) {
            layer.visible = visible;
            // Set popup enabled status if specified
            if (typeof popupEnabled === 'boolean' && 'popupEnabled' in layer) {
              (layer as any).popupEnabled = popupEnabled;
            }
            // console.log("Adding layer:", layer);
            view.map.add(layer);

            // Query total count for Reference Markers layer and store reference
            if (layer.title === "Reference Markers" && 'queryFeatureCount' in layer) {
              const featureLayer = layer as __esri.FeatureLayer;
              referenceMarkerLayerRef.current = featureLayer;
              featureLayer.load().then(() => {
                // Query without any filters to get total count
                featureLayer.queryFeatureCount({ where: "1=1" }).then(count => {
                  console.log("🔢 Total Reference Markers in layer:", count.toLocaleString());
                  // Initial reference marker count update
                  updateReferenceMarkerCount(view.zoom);
                }).catch(error => {
                  console.error("Error querying reference marker count:", error);
                });
              });
            }
          }
        });
        pmisOnly.forEach(({ layer, visible, popupEnabled }) => {
          if (layer) {
            layer.visible = visible;
            if (typeof popupEnabled === 'boolean' && 'popupEnabled' in layer) {
              (layer as any).popupEnabled = popupEnabled;
            }
            // Store reference to PMIS layer for renderer updates
            if (pmisNames.has(layer.title || '')) {
              pmisLayerRef.current = layer as __esri.GeoJSONLayer;
            }
            view.map.add(layer);
          }
        });
        // Keep the highlight layer on top
        if (pulseLayerRef.current) {
          try {
            (view.map as any).reorder(pulseLayerRef.current, (view.map as any).layers.length - 1);
          } catch { }
        }
        // Ensure PMIS ends up above other operational layers
        try {
          const pmis = view.map.layers.find((lyr: any) => pmisNames.has(lyr.title));
          if (pmis) {
            (view.map as any).reorder(pmis, (view.map as any).layers.length - 1);
          }
        } catch { }
        if (onMapLoaded) {
          onMapLoaded(map, view);
        }

        // // Initialize year layer manager if yearDropdown is provided
        // if (yearDropdown) {
        //   const pmis = view.map.layers.find((lyr: any) => pmisNames.has(lyr.title)) as any;
        //   if (pmis) {
        //     console.log("Initializing year layer manager with preloading...");
        //     yearLayerManagerRef.current = createYearLayerManager(view, pmis);

        //     // Hide the base PMIS layer since we'll be using year-specific layers
        //     pmis.visible = false;

        //     // Preload all years in background
        //     yearLayerManagerRef.current.preloadYears(yearDropdown.years, pmis).then(() => {
        //       console.log("All year layers preloaded successfully");

        //       // Set initial year to the selected year (instant, no fade)
        //       if (yearDropdown.selectedYear) {
        //         yearLayerManagerRef.current?.transitionToYear(yearDropdown.selectedYear, 0).then(() => {
        //           console.log(`Initial year set to ${yearDropdown.selectedYear}`);
        //         });
        //       }
        //     }).catch((error) => {
        //       console.error("Error preloading year layers:", error);
        //     });
        //   }
        // }
        // Initialize year layer manager if yearDropdown is provided
        if (yearDropdown) {
          const pmis = view.map.layers.find((lyr: any) => pmisNames.has(lyr.title)) as any;
          if (pmis) {
            console.log("Initializing year layer manager (lazy load mode)...");
            yearLayerManagerRef.current = createYearLayerManager(view, pmis);

            // Hide base PMIS layer (we will use dynamic year layers instead)
            pmis.visible = false;

            // Immediately load selected year (no preload)
            if (yearDropdown.selectedYear) {
              yearLayerManagerRef.current
                .transitionToYear(yearDropdown.selectedYear, 0)
                .then(() => {
                  console.log(`Initial year set to ${yearDropdown.selectedYear}`);
                })
                .catch((error) => {
                  console.error("Error setting initial year:", error);
                });
            }
          }
        }
      });
      // Update coordinates on pointer-move while preserving counts
      view.on('pointer-move', (event) => {
        const point = view.toMap({ x: event.x, y: event.y });
        if (point && typeof point.latitude === 'number' && typeof point.longitude === 'number') {
          const coordPart = `Zoom: ${view.zoom.toFixed(2)}, Coords: ${point.latitude.toFixed(6)}, ${point.longitude.toFixed(6)}`;
          updateZoomCoordsDisplay(coordPart);
        }
      });

      // Right-click event to copy coordinates
      view.on("pointer-down", async (event) => {
        if (event.button === 2) { // Right-click only
          event.stopPropagation();

          const point = view.toMap({ x: event.x, y: event.y });
          if (point && typeof point.latitude === 'number' && typeof point.longitude === 'number') {
            const coordsText = `${point.latitude.toFixed(6)}, ${point.longitude.toFixed(6)}`;

            try {
              await navigator.clipboard.writeText(coordsText);

              // Show a temporary notification
              const notification = document.createElement("div");
              notification.innerText = `Copied: ${coordsText}`;
              notification.style.position = "absolute";
              notification.style.top = `${event.y}px`;
              notification.style.left = `${event.x}px`;
              notification.style.backgroundColor = "black";
              notification.style.color = "white";
              notification.style.padding = "5px";
              notification.style.borderRadius = "5px";
              notification.style.zIndex = "1000";

              mapRef.current?.appendChild(notification);

              setTimeout(() => {
                notification.remove();
              }, 1500);
            } catch (err) {
              console.error("Failed to copy coordinates:", err);
            }
          }
        }
      });

      // Usage in getActiveLayers
      const getActiveLayers = (z: number) => layers.forEach((x) => {
        let feat = retrieveFeatureLayer(map, x.name);
        if (feat) { // Check if feat is defined
          view.whenLayerView(feat).then((y) => {
            displayFeatOnZoom(y, z);
          });
        }
      });

      if (showLegend) {
        // Create controls container
        const controlsContainer = document.createElement("div");
        controlsContainer.className = "map-legend-container";

        // Responsive padding: optimized for mobile
        const isMobileView = window.innerWidth < 768;
        controlsContainer.style.padding = isMobileView ? "6px" : "10px";
        controlsContainer.style.borderRadius = "6px";
        controlsContainer.style.display = "flex";
        controlsContainer.style.flexDirection = "column"; // Stack items vertically
        controlsContainer.style.gap = isMobileView ? "3px" : "8px"; // Balanced gap on mobile
        controlsContainer.style.maxWidth = isMobileView ? "180px" : "auto"; // Slightly wider on mobile for readability

        // Apply styles based on the selected theme
        if (theme === 'dark') {
          controlsContainer.style.backgroundColor = "#333"; // Dark gray background for dark theme
          controlsContainer.style.color = "#fff"; // White text for dark theme
          controlsContainer.style.boxShadow = "0 2px 5px rgba(255, 255, 255, 0.2)"; // Subtle shadow for depth
        } else {
          controlsContainer.style.backgroundColor = "#f0f0f0"; // Light gray background for light theme
          controlsContainer.style.color = "#000"; // Black text for light theme
          controlsContainer.style.boxShadow = "0 2px 5px rgba(0, 0, 0, 0.2)"; // Subtle shadow for depth
        }

        layers.forEach((x, index) => {
          // Skip this layer if showInLegend is explicitly false
          if (x.showInLegend === false) {
            return; // Don't render this layer in the legend
          }

          var checkbox = document.createElement("input");
          checkbox.type = "checkbox";
          checkbox.checked = x.visible;
          checkbox.id = `showLegend-ref-markers-${index}`; // Ensure a unique ID
          // Better touch targets for mobile
          if (isMobileView) {
            checkbox.style.width = "18px";
            checkbox.style.height = "18px";
            checkbox.style.minWidth = "18px";
            checkbox.style.minHeight = "18px";
            checkbox.style.cursor = "pointer";
          }

          // Create legend symbol (responsive sizing)
          var legendSymbol = document.createElement("span");
          legendSymbol.style.display = "inline-block";
          legendSymbol.style.width = isMobileView ? "12px" : "15px";
          legendSymbol.style.marginRight = isMobileView ? "4px" : "5px";
          legendSymbol.style.backgroundColor = x.legendColor || "gray";
          legendSymbol.style.marginLeft = isMobileView ? "2px" : "8px";

          // Style based on legendShape (with responsive sizing)
          switch (x.legendShape) {
            case 'dot':
              legendSymbol.style.height = isMobileView ? "12px" : "15px";
              legendSymbol.style.borderRadius = "50%";
              legendSymbol.style.border = "1px solid black"; // Add black border
              break;
            case 'square':
              legendSymbol.style.height = isMobileView ? "12px" : "15px";
              legendSymbol.style.borderRadius = "0";
              legendSymbol.style.border = "1px solid black"; // Add black border
              break;
            case 'line':
              legendSymbol.style.height = isMobileView ? "4px" : "4px";
              legendSymbol.style.borderRadius = "0";
              break;
            default:
              legendSymbol.style.height = isMobileView ? "12px" : "15px";
              legendSymbol.style.borderRadius = "50%";
              legendSymbol.style.border = "1px solid black"; // Add black border for consistency
          }


          var label = document.createElement("label");
          // For PMIS layers, standardize display name to "PMIS Data" so all modals match
          const isPmisName = x.name && (/pmis/i.test(x.name) || x.name === 'PMIS Data' || x.name === 'PMIS Condition Scores');
          label.innerText = isPmisName ? 'PMIS Data' : `${x.name}`;
          label.htmlFor = checkbox.id;
          label.style.marginLeft = isMobileView ? "4px" : "5px";
          label.style.fontWeight = "bold";
          label.style.fontSize = isMobileView ? "11px" : "14px"; // Improved readability on mobile
          label.style.lineHeight = isMobileView ? "1.2" : "1.5"; // Better line height for readability
          if (isMobileView) {
            label.style.cursor = "pointer";
            label.style.userSelect = "none"; // Prevent text selection on tap
          }

          var container = document.createElement("div");
          container.style.display = "flex";
          container.style.alignItems = "center"; // Center items vertically
          // Better touch target for mobile
          if (isMobileView) {
            container.style.minHeight = "24px";
            container.style.padding = "2px 0";
          }

          if (needCheckBox === false) {
            // Skip adding checkbox when explicitly set to false
          } else {
            // Default behavior: add checkbox
            container.appendChild(checkbox);
          }
          container.appendChild(legendSymbol); // Add legend symbol to the container
          container.appendChild(label);

          // Add highway filter dropdown for Highways layer
          const isHighwayLayer = x.name === 'Highways' || x.layer?.title === 'Highways';

          if (isHighwayLayer && onHighwayFilterChange) {
            const filterLabel = document.createElement("span");
            filterLabel.innerText = isMobileView ? "Type: " : "Filter: ";
            filterLabel.style.marginLeft = isMobileView ? "6px" : "12px";
            filterLabel.style.marginRight = isMobileView ? "3px" : "5px";
            filterLabel.style.fontSize = isMobileView ? "10px" : "12px";
            filterLabel.style.lineHeight = isMobileView ? "1.2" : "1.4";

            const filterSelect = document.createElement("select");
            filterSelect.id = 'highway-filter-select';
            filterSelect.style.padding = isMobileView ? "2px 4px" : "2px 4px";
            filterSelect.style.fontSize = isMobileView ? "10px" : "12px";
            filterSelect.style.border = "1px solid #ccc";
            filterSelect.style.borderRadius = "4px";
            filterSelect.style.minHeight = isMobileView ? "24px" : "auto";
            filterSelect.value = highwayFilter;
            filterSelect.disabled = !x.visible;
            if (isMobileView) {
              filterSelect.style.cursor = "pointer";
            }

            const filterOptions: Array<{ value: typeof highwayFilter; label: string }> = [
              { value: 'ih', label: 'Interstates' },
              { value: 'ih-us', label: 'IH + US' },
              { value: 'ih-us-sh', label: 'IH + US + SH' },
              { value: 'major', label: 'Major Roads' },
              { value: 'all', label: 'All Highways' },
            ];

            filterOptions.forEach(opt => {
              const option = document.createElement("option");
              option.value = opt.value;
              option.textContent = opt.label;
              filterSelect.appendChild(option);
            });

            filterSelect.addEventListener("change", (e) => {
              const target = e.target as HTMLSelectElement;
              const newFilter = target.value as typeof highwayFilter;
              onHighwayFilterChange(newFilter);

              // Apply filter to highway layer
              const feat = retrieveFeatureLayer(map, x.name);
              if (feat && 'definitionExpression' in feat) {
                const featureLayer = feat as __esri.FeatureLayer;
                switch (newFilter) {
                  case 'ih':
                    featureLayer.definitionExpression = "SUBSTRING(RTE_NM,1,2)='IH'";
                    break;
                  case 'ih-us':
                    featureLayer.definitionExpression = "(SUBSTRING(RTE_NM,1,2)='IH' or SUBSTRING(RTE_NM,1,2)='US')";
                    break;
                  case 'ih-us-sh':
                    featureLayer.definitionExpression = "(SUBSTRING(RTE_NM,1,2)='IH' or SUBSTRING(RTE_NM,1,2)='US' or SUBSTRING(RTE_NM,1,2)='SH')";
                    break;
                  case 'major':
                    featureLayer.definitionExpression = "(SUBSTRING(RTE_NM,1,2)='IH' or SUBSTRING(RTE_NM,1,2)='US' or SUBSTRING(RTE_NM,1,2)='SH' or SUBSTRING(RTE_NM,1,2)='SL')";
                    break;
                  case 'all':
                    featureLayer.definitionExpression = "1=1";
                    break;
                  default:
                    featureLayer.definitionExpression = "(SUBSTRING(RTE_NM,1,2)='IH' or SUBSTRING(RTE_NM,1,2)='US')";
                }
              }
            });

            const filterContainer = document.createElement('span');
            filterContainer.id = 'highway-filter-container';
            filterContainer.style.display = 'inline-flex';
            filterContainer.style.alignItems = 'center';
            filterContainer.style.gap = isMobileView ? '3px' : '4px';
            filterContainer.style.opacity = x.visible ? '1' : '0.5';
            filterContainer.appendChild(filterLabel);
            filterContainer.appendChild(filterSelect);

            container.appendChild(filterContainer);
          }

          // Add score type dropdown for PMIS layers (above year dropdown)
          const isPmisLayer =
            (x.name && (x.name === 'PMIS Data' || x.name === 'PMIS Condition Scores' || /pmis/i.test(x.name))) ||
            ((x.layer as any)?.title === 'PMIS Data') ||
            (typeof (x.layer as any)?.url === 'string' && /pmis_lines_\d{4}\.geojson/i.test((x.layer as any).url));

          if (isPmisLayer && onScoreTypeChange) {
            const scoreTypeLabel = document.createElement("span");
            scoreTypeLabel.innerText = isMobileView ? "Type: " : "Score: ";
            scoreTypeLabel.style.marginLeft = isMobileView ? "6px" : "12px";
            scoreTypeLabel.style.marginRight = isMobileView ? "3px" : "5px";
            scoreTypeLabel.style.fontSize = isMobileView ? "10px" : "12px";
            scoreTypeLabel.style.lineHeight = isMobileView ? "1.2" : "1.4";

            const scoreTypeSelect = document.createElement("select");
            scoreTypeSelect.id = 'pmis-score-type-select';
            scoreTypeSelect.style.padding = isMobileView ? "2px 4px" : "2px 4px";
            scoreTypeSelect.style.fontSize = isMobileView ? "10px" : "12px";
            scoreTypeSelect.style.border = "1px solid #ccc";
            scoreTypeSelect.style.borderRadius = "4px";
            scoreTypeSelect.style.minHeight = isMobileView ? "24px" : "auto";
            scoreTypeSelect.value = scoreType;
            scoreTypeSelect.disabled = !x.visible;
            if (isMobileView) {
              scoreTypeSelect.style.cursor = "pointer";
            }

            const scoreTypes: Array<{ value: ScoreType; label: string }> = [
              { value: 'condition', label: 'Condition' },
              { value: 'distress', label: 'Distress' },
              { value: 'ride', label: 'Ride' },
              { value: 'aadt', label: 'Traffic' },
            ];

            scoreTypes.forEach(st => {
              const option = document.createElement("option");
              option.value = st.value;
              option.textContent = st.label;
              scoreTypeSelect.appendChild(option);
            });

            scoreTypeSelect.addEventListener("change", (e) => {
              const target = e.target as HTMLSelectElement;
              const newScoreType = target.value as ScoreType;
              onScoreTypeChange(newScoreType);

              // Reset visible categories for the new score type
              const newCategories = new Set(getCategoriesForScoreType(newScoreType));
              visibleCategoriesRef.current = newCategories;
              if ((window as any).__setVisibleCategories) {
                (window as any).__setVisibleCategories(newCategories);
              }

              // Update legend colors with new categories
              if ((window as any).__updatePmisLegend) {
                (window as any).__updatePmisLegend(newScoreType, newCategories);
              }
            });

            const scoreTypeContainer = document.createElement('span');
            scoreTypeContainer.id = 'pmis-score-type-container';
            scoreTypeContainer.style.display = 'inline-flex';
            scoreTypeContainer.style.alignItems = 'center';
            scoreTypeContainer.style.gap = isMobileView ? '3px' : '4px';
            scoreTypeContainer.style.opacity = x.visible ? '1' : '0.5';
            scoreTypeContainer.appendChild(scoreTypeLabel);
            scoreTypeContainer.appendChild(scoreTypeSelect);

            container.appendChild(scoreTypeContainer);
          }

          // Add year dropdown for PMIS layers (inline with checkbox and label)
          if (isPmisLayer && yearDropdown) {
            const yearLabel = document.createElement("span");
            yearLabel.innerText = isMobileView ? "Yr: " : "Year: "; // Shorter label on mobile
            yearLabel.style.marginLeft = isMobileView ? "6px" : "12px";
            yearLabel.style.marginRight = isMobileView ? "3px" : "5px";
            yearLabel.style.fontSize = isMobileView ? "10px" : "12px";
            yearLabel.style.lineHeight = isMobileView ? "1.2" : "1.4";

            const yearSelect = document.createElement("select");
            yearSelect.style.padding = isMobileView ? "2px 4px" : "2px 4px"; // Better touch target
            yearSelect.style.fontSize = isMobileView ? "10px" : "12px";
            yearSelect.style.border = "1px solid #ccc";
            yearSelect.style.borderRadius = "4px";
            yearSelect.style.minHeight = isMobileView ? "24px" : "auto"; // Better touch target
            yearSelect.value = yearDropdown.selectedYear.toString();
            yearSelect.disabled = !x.visible; // Disable when PMIS is unchecked
            if (isMobileView) {
              yearSelect.style.cursor = "pointer";
            }

            yearDropdown.years.forEach(year => {
              const option = document.createElement("option");
              option.value = year.toString();
              option.textContent = year.toString();
              yearSelect.appendChild(option);
            });

            yearSelect.addEventListener("change", (e) => {
              const target = e.target as HTMLSelectElement;
              const newYear = parseInt(target.value, 10);

              // Inform parent first
              yearDropdown.onYearChange(newYear);

              // Use fade transition if year layer manager is available
              if (yearLayerManagerRef.current) {
                console.log(`Transitioning to year ${newYear} with fade...`);

                yearLayerManagerRef.current.transitionToYear(newYear, 1200).then(() => {
                  console.log(`Fade transition to year ${newYear} complete`);

                  // After switching year, clear highlight and nudge view so MapShell's stationary watcher redraws highlights
                  try {
                    const hl = (view.map as any).findLayerById?.('pmis-extent-highlight') as any;
                    if (hl) hl.removeAll();
                    view.goTo({ center: view.center, zoom: view.zoom }, { animate: false } as any);
                  } catch (error) {
                    console.warn("Could not clear highlights:", error);
                  }
                }).catch((error) => {
                  console.error("Error during year transition:", error);
                });
              } else {
                // Fallback to old behavior if manager not available
                console.warn("Year layer manager not available, using fallback swap");
                try {
                  // Find existing PMIS layer by id or title
                  let pmisLayer = (view.map as any).findLayerById?.('pmis-geojson') as any;
                  if (!pmisLayer) {
                    pmisLayer = (view.map as any).layers.find((l: any) => l?.title === 'PMIS Data');
                  }
                  if (!pmisLayer) return;

                  const wasVisible = !!pmisLayer.visible;
                  const currentUrl: string | undefined = (pmisLayer as any).url;
                  if (currentUrl && /pmis_lines_\d{4}\.geojson/i.test(currentUrl)) {
                    const newUrl = currentUrl.replace(/pmis_lines_\d{4}\.geojson/i, `pmis_lines_${newYear}.geojson`);
                    // Always replace the layer to guarantee reload across browsers
                    const replacement = new GeoJSONLayer({
                      id: pmisLayer.id || 'pmis-geojson',
                      title: pmisLayer.title || 'PMIS Data',
                      url: newUrl,
                      popupTemplate: (pmisLayer as any).popupTemplate,
                      outFields: ['*'],
                      renderer: (pmisLayer as any).renderer,
                    });
                    const mapRef: any = view.map;
                    const idx = mapRef.layers.indexOf(pmisLayer);
                    mapRef.remove(pmisLayer);
                    mapRef.add(replacement);
                    if (idx >= 0) mapRef.reorder(replacement, idx);
                    (replacement as any).visible = wasVisible;
                    // After switching year, clear highlight and nudge view so MapShell's stationary watcher redraws highlights
                    try {
                      const hl = (view.map as any).findLayerById?.('pmis-extent-highlight') as any;
                      if (hl) hl.removeAll();
                      view.goTo({ center: view.center, zoom: view.zoom }, { animate: false } as any);
                    } catch { }
                  }
                } catch (error) {
                  console.error("Error in fallback year change:", error);
                }
              }
            });

            // Wrap year controls in a container with a stable id for visibility toggling
            const yearContainer = document.createElement('span');
            yearContainer.id = 'pmis-year-container';
            yearContainer.style.display = 'inline-flex';
            yearContainer.style.alignItems = 'center';
            yearContainer.style.gap = isMobileView ? '3px' : '4px'; // Balanced gap on mobile
            yearContainer.style.opacity = x.visible ? '1' : '0.5';
            yearContainer.appendChild(yearLabel);
            yearContainer.appendChild(yearSelect);

            container.appendChild(yearContainer);
          }

          controlsContainer.appendChild(container);

          // Detailed PMIS Score legend (stacked under PMIS row) - dynamic based on score type
          if (x.name === 'PMIS Data' || x.name === 'PMIS Condition Scores') {
            const condLegend = document.createElement('div');
            condLegend.id = `pmis-condition-legend-${index}`;
            condLegend.style.display = 'flex';
            condLegend.style.flexDirection = 'column';
            condLegend.style.gap = isMobileView ? '2px' : '4px';
            condLegend.style.marginTop = isMobileView ? '4px' : '6px';
            condLegend.style.marginLeft = isMobileView ? '18px' : '25px';

            // Function to update legend based on score type
            const updateLegendForScoreType = (currentScoreType: ScoreType, currentVisibleCategories?: Set<string>) => {
              // Clear existing legend items
              condLegend.innerHTML = '';

              const rows = getLegendInfo(currentScoreType);
              const visibleCats = currentVisibleCategories || visibleCategoriesRef.current;

              rows.forEach(r => {
                const category = getCategoryFromLabel(r.label);
                const isVisible = visibleCats.has(category);

                const row = document.createElement('div');
                row.style.display = 'flex';
                row.style.alignItems = 'center';
                row.style.minHeight = isMobileView ? '18px' : 'auto';
                row.style.cursor = 'pointer';
                row.style.userSelect = 'none';
                row.style.padding = isMobileView ? '2px 4px' : '2px 6px';
                row.style.marginLeft = isMobileView ? '-4px' : '-6px';
                row.style.borderRadius = '4px';
                row.style.transition = 'background-color 0.15s ease';
                row.dataset.category = category;

                const swatch = document.createElement('span');
                swatch.style.display = 'inline-block';
                swatch.style.width = isMobileView ? '14px' : '18px';
                swatch.style.height = isMobileView ? '4px' : '4px';
                swatch.style.backgroundColor = r.color;
                swatch.style.marginRight = isMobileView ? '5px' : '8px';
                swatch.style.borderRadius = '2px';
                swatch.style.flexShrink = '0';
                swatch.style.transition = 'opacity 0.15s ease';

                const text = document.createElement('span');
                text.textContent = r.label;
                text.style.fontSize = isMobileView ? '10px' : '12px';
                text.style.lineHeight = isMobileView ? '1.2' : '1.4';
                text.style.whiteSpace = 'nowrap';
                text.style.transition = 'opacity 0.15s ease, text-decoration 0.15s ease';

                // Apply visual state based on visibility
                if (!isVisible) {
                  swatch.style.opacity = '0.3';
                  text.style.opacity = '0.5';
                  text.style.textDecoration = 'line-through';
                }

                // Hover effect
                row.addEventListener('mouseenter', () => {
                  row.style.backgroundColor = theme === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)';
                });
                row.addEventListener('mouseleave', () => {
                  row.style.backgroundColor = 'transparent';
                });

                // Click handler to toggle visibility
                row.addEventListener('click', () => {
                  const currentCats = visibleCategoriesRef.current;
                  const newCats = new Set(currentCats);

                  if (newCats.has(category)) {
                    // Don't allow hiding all categories
                    if (newCats.size > 1) {
                      newCats.delete(category);
                    }
                  } else {
                    newCats.add(category);
                  }

                  // Update the ref immediately for DOM consistency
                  visibleCategoriesRef.current = newCats;

                  // Update visual state
                  const isNowVisible = newCats.has(category);
                  swatch.style.opacity = isNowVisible ? '1' : '0.3';
                  text.style.opacity = isNowVisible ? '1' : '0.5';
                  text.style.textDecoration = isNowVisible ? 'none' : 'line-through';

                  // Trigger React state update via global callback
                  if ((window as any).__setVisibleCategories) {
                    (window as any).__setVisibleCategories(newCats);
                  }
                });

                row.appendChild(swatch);
                row.appendChild(text);
                condLegend.appendChild(row);
              });
            };

            // Store the setter function globally so DOM event handlers can update React state
            (window as any).__setVisibleCategories = (newCats: Set<string>) => {
              setVisibleCategories(newCats);
            };

            // Initialize with current score type
            updateLegendForScoreType(scoreType);

            // Store update function globally so score type dropdown can call it
            (window as any).__updatePmisLegend = updateLegendForScoreType;

            // Initial state mirrors PMIS visibility
            condLegend.style.opacity = checkbox.checked ? '1' : '0.5';
            condLegend.style.display = checkbox.checked ? 'flex' : 'none';
            controlsContainer.appendChild(condLegend);
          }

          checkbox.addEventListener("change", () => {
            const feat = retrieveFeatureLayer(map, x.name);
            if (feat) {
              feat.visible = checkbox.checked; // Update layer visibility based on checkbox state
            }

            // Handle Reference Markers layer visibility changes
            if (x.name === 'Reference Markers') {
              updateReferenceMarkerCount(view.zoom);
            }

            // Handle Highways layer visibility changes
            if (x.name === 'Highways' || x.layer.title === 'Highways') {
              const filterContainer = document.getElementById('highway-filter-container');
              if (filterContainer) {
                const filterSelect = filterContainer.querySelector('select') as HTMLSelectElement;
                if (filterSelect) {
                  filterSelect.disabled = !checkbox.checked;
                  filterContainer.style.opacity = checkbox.checked ? "1" : "0.5";
                }
              }
            }

            // Handle PMIS Data layer visibility changes
            if (x.name === 'PMIS Data' || x.name === 'PMIS Condition Scores') {
              // If using year dropdown, control year layer manager visibility
              if (yearDropdown && yearLayerManagerRef.current) {
                yearLayerManagerRef.current.setVisibility(checkbox.checked);
              }

              // Also toggle the highlight layer visibility
              const highlightLayer = view.map.findLayerById('unified-highlight-layer');
              if (highlightLayer) {
                highlightLayer.visible = checkbox.checked;
              }

              // Handle score type dropdown
              const scoreTypeContainer = document.getElementById('pmis-score-type-container');
              if (scoreTypeContainer) {
                const scoreTypeSelect = scoreTypeContainer.querySelector('select') as HTMLSelectElement;
                if (scoreTypeSelect) {
                  scoreTypeSelect.disabled = !checkbox.checked;
                  scoreTypeContainer.style.opacity = checkbox.checked ? "1" : "0.5";
                }
              }

              // Handle year dropdown
              const yearContainer = document.getElementById('pmis-year-container');
              if (yearContainer) {
                const yearSelect = yearContainer.querySelector('select') as HTMLSelectElement;
                if (yearSelect) {
                  yearSelect.disabled = !checkbox.checked;
                  // Grey out the year container when disabled
                  yearContainer.style.opacity = checkbox.checked ? "1" : "0.5";
                }
              }
              // Notify parent component about PMIS visibility change
              if (onPmisVisibilityChange) {
                onPmisVisibilityChange(checkbox.checked);
              }
            }

            // Toggle Condition Score legend for PMIS layers
            if (x.name === 'PMIS Data' || x.name === 'PMIS Condition Scores') {
              const condLegend = document.getElementById(`pmis-condition-legend-${index}`) as HTMLElement | null;
              if (condLegend) {
                condLegend.style.opacity = checkbox.checked ? '1' : '0.5';
                condLegend.style.display = checkbox.checked ? 'flex' : 'none';
              }
            }
          });

        });

        // Add legend to UI with responsive positioning
        view.ui.add(controlsContainer, "top-right");

        // On mobile, add additional top margin to avoid overlap with search bar and other controls
        if (isMobileView) {
          controlsContainer.style.marginTop = "55px"; // Increased to account for full-width search bar
          controlsContainer.style.marginRight = "8px"; // Add right margin for better spacing
          controlsContainer.style.maxHeight = "calc(100vh - 110px)"; // Prevent legend from going off-screen
          controlsContainer.style.overflowY = "auto"; // Allow scrolling if legend is too tall
          controlsContainer.style.overflowX = "hidden";
          // Better touch scrolling on mobile
          (controlsContainer.style as any).WebkitOverflowScrolling = "touch";
        }
      }
      const searchWidget = new Search({
        view: view,
        sources: searchSources,
        popupEnabled: false,        // Don't show popup on search result
        resultGraphicEnabled: false, // Don't show result graphic marker
      });

      // Add the search widget to view.ui (but hide it initially)
      view.ui.add(searchWidget, 'top-left');
      view.ui.components = (["attribution", "zoom", "compass"]);

      // Style search widget for mobile - make it full width
      const isMobileView = window.innerWidth < 768;

      const applyMobileStyles = () => {
        const searchContainer = searchWidget.container as HTMLElement;
        if (searchContainer) {
          const isMobile = window.innerWidth < 768;
          if (isMobile) {
            // Remove from ArcGIS UI positioning on mobile for full control
            const parentElement = searchContainer.parentElement;
            if (parentElement && parentElement.classList.contains('esri-ui-corner')) {
              // Remove ArcGIS positioning classes
              searchContainer.style.position = 'fixed !important' as any;
            }

            // Make search widget full width on mobile
            searchContainer.style.position = 'fixed';
            searchContainer.style.left = '8px';
            searchContainer.style.right = '8px';
            searchContainer.style.top = '8px';
            searchContainer.style.width = 'calc(100vw - 16px)'; // Use viewport width
            searchContainer.style.maxWidth = 'calc(100vw - 16px)';
            searchContainer.style.minWidth = '0';
            searchContainer.style.boxSizing = 'border-box';
            searchContainer.style.padding = '0';
            searchContainer.style.margin = '0';
            searchContainer.style.zIndex = '999';

            // Force all ESRI search elements to be full width
            const esriSearch = searchContainer.querySelector('.esri-search') as HTMLElement;
            if (esriSearch) {
              esriSearch.style.width = '100%';
              esriSearch.style.maxWidth = '100%';
              esriSearch.style.minWidth = '0';
              esriSearch.style.boxSizing = 'border-box';
            }

            // Target the form container
            const esriForm = searchContainer.querySelector('.esri-search__form') as HTMLElement;
            if (esriForm) {
              esriForm.style.width = '100%';
              esriForm.style.maxWidth = '100%';
              esriForm.style.boxSizing = 'border-box';
            }

            // Target the input container
            const esriInputContainer = searchContainer.querySelector('.esri-search__input-container') as HTMLElement;
            if (esriInputContainer) {
              esriInputContainer.style.width = '100%';
              esriInputContainer.style.maxWidth = '100%';
              esriInputContainer.style.boxSizing = 'border-box';
            }

            // Target all nested elements to ensure proper sizing
            const allInputs = searchContainer.querySelectorAll('input');
            const allDivs = searchContainer.querySelectorAll('div');

            // Style all input elements aggressively
            allInputs.forEach((input) => {
              (input as HTMLElement).style.width = '100%';
              (input as HTMLElement).style.maxWidth = '100%';
              (input as HTMLElement).style.minWidth = '0';
              (input as HTMLElement).style.boxSizing = 'border-box';
              (input as HTMLElement).style.fontSize = '14px';
              (input as HTMLElement).style.padding = '10px 12px';
            });

            // Ensure all container divs respect width constraints
            allDivs.forEach((div) => {
              const divEl = div as HTMLElement;
              // Apply to all divs that might constrain width
              if (divEl.className && divEl.className.includes('esri-search')) {
                divEl.style.width = '100%';
                divEl.style.maxWidth = '100%';
                divEl.style.minWidth = '0';
                divEl.style.boxSizing = 'border-box';
              }
            });

            // Target the main search input specifically
            const searchInput = searchContainer.querySelector('input.esri-search__input') as HTMLInputElement;
            if (searchInput) {
              searchInput.style.width = '100%';
              searchInput.style.maxWidth = '100%';
              searchInput.style.minWidth = '0';
              searchInput.style.fontSize = '14px';
              searchInput.style.padding = '10px 12px';
              searchInput.style.boxSizing = 'border-box';
            }
          } else {
            // Reset to default on desktop
            searchContainer.style.position = '';
            searchContainer.style.left = '';
            searchContainer.style.right = '';
            searchContainer.style.top = '';
            searchContainer.style.width = '';
            searchContainer.style.maxWidth = '';
            searchContainer.style.minWidth = '';
            searchContainer.style.boxSizing = '';
            searchContainer.style.padding = '';
            searchContainer.style.margin = '';
            searchContainer.style.zIndex = '';

            // Reset ESRI elements
            const esriSearch = searchContainer.querySelector('.esri-search') as HTMLElement;
            if (esriSearch) {
              esriSearch.style.width = '';
              esriSearch.style.maxWidth = '';
              esriSearch.style.minWidth = '';
            }

            // Reset input styles
            const allInputs = searchContainer.querySelectorAll('input');
            allInputs.forEach((input) => {
              (input as HTMLElement).style.width = '';
              (input as HTMLElement).style.maxWidth = '';
              (input as HTMLElement).style.minWidth = '';
              (input as HTMLElement).style.boxSizing = '';
              (input as HTMLElement).style.fontSize = '';
              (input as HTMLElement).style.padding = '';
            });
          }
        }
      };

      // Wait for widget to render, then style it with multiple attempts
      // ArcGIS widgets can take time to fully initialize
      const applyStylesWithRetry = (attempts = 0) => {
        if (attempts > 5) return; // Max 5 attempts

        setTimeout(() => {
          applyMobileStyles();
          // Check if styles were applied, retry if needed
          const searchContainer = searchWidget.container as HTMLElement;
          if (isMobileView && searchContainer) {
            const computedWidth = window.getComputedStyle(searchContainer).width;
            const viewportWidth = window.innerWidth;
            // Check if width is close to viewport width (accounting for margins)
            const expectedWidth = viewportWidth - 16;
            const actualWidth = parseFloat(computedWidth);
            if (actualWidth < expectedWidth - 50) { // Allow 50px tolerance
              applyStylesWithRetry(attempts + 1);
            }
          }
        }, attempts === 0 ? 100 : 200 * (attempts + 1));
      };

      if (isMobileView) {
        applyStylesWithRetry();
      }

      // Handle window resize
      const handleResize = () => {
        if (resizeTimeout) {
          clearTimeout(resizeTimeout);
        }
        resizeTimeout = setTimeout(() => {
          applyMobileStyles();
        }, 150);
      };
      window.addEventListener('resize', handleResize);

      // Store cleanup function for resize handler
      cleanupResize = () => {
        window.removeEventListener('resize', handleResize);
        if (resizeTimeout) {
          clearTimeout(resizeTimeout);
        }
      };

      // Surface search events to parent for integrations (e.g., opening modals)
      try {
        searchWidget.on('search-complete', (evt: any) => {
          if (onSearchComplete) onSearchComplete(evt);
        });
        searchWidget.on('select-result', (evt: any) => {
          if (onSelectResult) onSelectResult(evt);
        });
      } catch (err) {
        console.warn('Search event wiring failed:', err);
      }

      // Make search results panel draggable
      const makeSearchResultsDraggable = () => {
        // Find the search results menu
        const searchContainer = searchWidget.container as HTMLElement;
        if (!searchContainer) return;

        const resultsMenu = searchContainer.querySelector('.esri-search__suggestions-menu') as HTMLElement;
        if (!resultsMenu) {
          // Retry after a short delay if menu not found yet
          setTimeout(makeSearchResultsDraggable, 100);
          return;
        }

        // Only make draggable if not already set up
        if (resultsMenu.classList.contains('draggable-setup')) return;
        resultsMenu.classList.add('draggable-setup');

        // Make it position absolute/fixed for dragging
        resultsMenu.style.position = 'fixed';
        resultsMenu.style.cursor = 'move';
        resultsMenu.style.zIndex = '1000';

        let isDragging = false;
        let currentX = 0;
        let currentY = 0;
        let initialX = 0;
        let initialY = 0;
        let xOffset = 0;
        let yOffset = 0;

        const dragStart = (e: MouseEvent | TouchEvent) => {
          if (e.type === "touchstart") {
            initialX = (e as TouchEvent).touches[0].clientX - xOffset;
            initialY = (e as TouchEvent).touches[0].clientY - yOffset;
          } else {
            initialX = (e as MouseEvent).clientX - xOffset;
            initialY = (e as MouseEvent).clientY - yOffset;
          }

          // Only drag if clicking on the header/title area, not on result items
          const target = e.target as HTMLElement;
          if (target.closest('.esri-menu__list-item')) {
            return; // Don't drag if clicking on a result item
          }

          isDragging = true;
          resultsMenu.style.cursor = 'grabbing';
        };

        const drag = (e: MouseEvent | TouchEvent) => {
          if (isDragging) {
            e.preventDefault();

            if (e.type === "touchmove") {
              currentX = (e as TouchEvent).touches[0].clientX - initialX;
              currentY = (e as TouchEvent).touches[0].clientY - initialY;
            } else {
              currentX = (e as MouseEvent).clientX - initialX;
              currentY = (e as MouseEvent).clientY - initialY;
            }

            xOffset = currentX;
            yOffset = currentY;

            resultsMenu.style.transform = `translate(${currentX}px, ${currentY}px)`;
          }
        };

        const dragEnd = () => {
          isDragging = false;
          resultsMenu.style.cursor = 'move';
        };

        resultsMenu.addEventListener('mousedown', dragStart as any);
        document.addEventListener('mousemove', drag as any);
        document.addEventListener('mouseup', dragEnd);
        resultsMenu.addEventListener('touchstart', dragStart as any);
        document.addEventListener('touchmove', drag as any);
        document.addEventListener('touchend', dragEnd);
      };

      // Watch for search results to appear
      searchWidget.on('search-complete', () => {
        setTimeout(makeSearchResultsDraggable, 100);
      });

      // Dynamically adjust view to ensure popup is fully visible
      reactiveUtils.watch(
        () => view.popup?.visible,
        (visible) => {
          if (visible) {
            // Wait for popup to render
            setTimeout(() => {
              const popupEl = document.querySelector('.esri-popup__main-container') as HTMLElement;
              if (!popupEl || !view.popup?.location) return;

              const popupRect = popupEl.getBoundingClientRect();
              const mapContainer = view.container as HTMLElement;
              const mapRect = mapContainer.getBoundingClientRect();

              // Calculate how much the popup is cut off
              let panX = 0;
              let panY = 0;

              // Check top
              if (popupRect.top < mapRect.top + 10) {
                panY = (mapRect.top + 10) - popupRect.top + 20;
              }
              // Check bottom
              if (popupRect.bottom > mapRect.bottom - 10) {
                panY = mapRect.bottom - 10 - popupRect.bottom - 20;
              }
              // Check left
              if (popupRect.left < mapRect.left + 10) {
                panX = (mapRect.left + 10) - popupRect.left + 20;
              }
              // Check right
              if (popupRect.right > mapRect.right - 10) {
                panX = mapRect.right - 10 - popupRect.right - 20;
              }

              // Pan the view if needed
              if (panX !== 0 || panY !== 0) {
                const currentCenter = view.toScreen(view.center);
                if (!currentCenter) return;
                const newCenter = view.toMap({
                  x: currentCenter.x - panX,
                  y: currentCenter.y - panY
                });
                view.goTo({ center: newCenter }, { duration: 300, easing: 'ease-out' });
              }
            }, 100);
          }
        }
      );

      setMapView(view);
      view.watch('zoom', (newZoom) => {
        getActiveLayers(newZoom)
      });
    }

    return () => {
      if (pulseLayerRef.current) {
        stopPulsingHighlight(pulseLayerRef.current as any);
      }
      if (yearLayerManagerRef.current) {
        yearLayerManagerRef.current.cleanup();
        yearLayerManagerRef.current = null;
      }
      // Cleanup resize handler if it exists
      if (cleanupResize) {
        cleanupResize();
      }
      if (view) {
        view.destroy();
      }
    };
  }, []);

  useEffect(() => {
    if (!mapView || !mapView.map || !basemapUrl) return;
    const isVector = basemapUrl.endsWith(".json") || basemapUrl.includes("VectorTileServer");

    const newBaseLayer = isVector
      ? new VectorTileLayer({
        url: newBaseMapUrl || basemapUrl,
        opacity: mapOpacity / 100 // Convert percentage to decimal
      })
      : new TileLayer({
        url: newBaseMapUrl || basemapUrl,
        opacity: mapOpacity / 100 // Convert percentage to decimal
      });

    const newBasemap = new Basemap({
      baseLayers: [newBaseLayer],
    });

    // Safely set new basemap
    mapView.map.basemap = newBasemap;
  }, [basemapUrl, mapView]);

  // Add new effect to handle opacity changes separately
  useEffect(() => {
    if (!mapView || !mapView.map || !mapView.map.basemap) return;

    // Update opacity of the current basemap's baseLayer
    const baseLayer = mapView.map.basemap.baseLayers.getItemAt(0);
    if (baseLayer) {
      baseLayer.opacity = mapOpacity / 100;
    }
  }, [mapOpacity, mapView]);

  useEffect(() => {
    if (visiblePointCount !== undefined && totalPointCount) {
      const percentage = ((visiblePointCount / totalPointCount) * 100).toFixed(1);
      stationCountInfoRef.current = `Stations: ${visiblePointCount.toLocaleString()}/${totalPointCount.toLocaleString()} (${percentage}%)`;

      // Update the display if the element exists
      const zoomCoordsDiv = document.getElementById('zoom-coords-display');
      if (zoomCoordsDiv && mapView) {
        // Get the current coordinate part of the text
        const currentText = zoomCoordsDiv.innerText;
        const coordPart = currentText.split(' | ')[0] || currentText;

        // Build the complete display text
        const parts = [coordPart];
        if (stationCountInfoRef.current) {
          parts.push(stationCountInfoRef.current);
        }
        if (referenceMarkerCountRef.current) {
          parts.push(referenceMarkerCountRef.current);
        }
        zoomCoordsDiv.innerText = parts.join(' | ');
      }
    }
  }, [visiblePointCount, totalPointCount, mapView]);


  useEffect(() => {

    if (!selectedPointId) {
      console.log('No selected point, skipping highlight.');
      return;
    }
    if (!mapView || !mapView.ready) {
      console.error("MapView not ready:", { mapView });
      return;
    }
    const pointData = data.find(d => d.intId === selectedPointId);
    const geometry = pointData?.geometry;
    let point_line: Point | Polyline | undefined;

    if (geometry) {
      if (geometry.type === "Point") {
        // For Point geometry, we use the previous point-based animation
        point_line = new Point({
          longitude: geometry.coordinates[0],
          latitude: geometry.coordinates[1]
        });
      } else if (geometry.type === "LineString" || geometry.type === "MultiLineString") {
        // For LineString and MultiLineString, create a flickering line effect
        point_line = new Polyline({
          paths: geometry.coordinates, // assuming coordinates is an array of [x, y] pairs
          spatialReference: { wkid: 4326 }
        });
      }
      // Use reusable pulsing highlight for consistency
      if (point_line && pulseLayerRef.current) {
        stopPulsingHighlight(pulseLayerRef.current as any);
        startPulsingHighlight(pulseLayerRef.current as any, point_line);
      }

      if (point_line) {
        mapView.goTo({
          target: point_line,
          zoom: 10,
        }).catch(error => {
          console.error('Error in goTo:', error);
        });
      }
    } else {
      console.log('No coordinates available');
    }
  }, [selectedPointId, mapView]);

  useEffect(() => {
    // Clear coordinates when changing pages
    if (pulseLayerRef.current) {
      stopPulsingHighlight(pulseLayerRef.current as any);
      setSelectedPointId(null);
    }
  }, [pathname]);








  // Update PMIS layer renderer when score type changes



  useEffect(() => {
    console.log(`Updating PMIS renderer to ${scoreType}`);
    const newRenderer = getRendererForScoreType(scoreType, 2, 0.9);

    // If using year layer manager, update all year layers
    if (yearLayerManagerRef.current) {
      yearLayerManagerRef.current.updateRenderer(newRenderer);
    }
    // Otherwise update the base PMIS layer
    else if (pmisLayerRef.current) {
      (pmisLayerRef.current as any).renderer = newRenderer;
      pmisLayerRef.current.refresh();
    }

    // Reset visible categories when score type changes
    const newCategories = new Set(getCategoriesForScoreType(scoreType));
    setVisibleCategories(newCategories);
    visibleCategoriesRef.current = newCategories;

    // Clear any existing filters when score type changes
    if (yearLayerManagerRef.current) {
      yearLayerManagerRef.current.updateFilter(newCategories, scoreType);
    } else if (pmisLayerRef.current) {
      pmisLayerRef.current.definitionExpression = "1=1";
    }
  }, [scoreType]);

  // Sync ref with state for use in DOM event handlers
  useEffect(() => {
    visibleCategoriesRef.current = visibleCategories;
  }, [visibleCategories]);

  // Apply filter when visible categories change
  useEffect(() => {
    console.log(`Applying category filter:`, Array.from(visibleCategories));

    // Notify all listeners (like MapShell) about category visibility changes
    // This allows highlight-layers to be filtered in sync with the PMIS layer
    const handlers = (window as any).__visibleCategoriesHandlers as Array<(cats: Set<string>, type: string) => void> | undefined;
    if (handlers && handlers.length > 0) {
      handlers.forEach(handler => {
        try {
          handler(visibleCategories, scoreType);
        } catch (err) {
          console.warn('Error in visibility handler:', err);
        }
      });
    }

    if (yearLayerManagerRef.current) {
      yearLayerManagerRef.current.updateFilter(visibleCategories, scoreType);
    } else if (pmisLayerRef.current) {
      // Build definition expression for single PMIS layer
      const allCategories = getCategoriesForScoreType(scoreType);
      const isAllVisible = allCategories.every(cat => visibleCategories.has(cat));

      if (isAllVisible) {
        pmisLayerRef.current.definitionExpression = "1=1";
      } else {
        // Use the same filter logic as yearLayerTransition
        let fieldName: string;
        const categoryExpressions: string[] = [];

        switch (scoreType) {
          case 'condition':
            fieldName = 'TX_CONDITION_SCORE';
            if (!visibleCategories.has('Invalid')) categoryExpressions.push(`NOT (${fieldName} < 1)`);
            if (!visibleCategories.has('Very Good')) categoryExpressions.push(`NOT (${fieldName} >= 90)`);
            if (!visibleCategories.has('Good')) categoryExpressions.push(`NOT (${fieldName} >= 70 AND ${fieldName} < 90)`);
            if (!visibleCategories.has('Fair')) categoryExpressions.push(`NOT (${fieldName} >= 50 AND ${fieldName} < 70)`);
            if (!visibleCategories.has('Poor')) categoryExpressions.push(`NOT (${fieldName} >= 35 AND ${fieldName} < 50)`);
            if (!visibleCategories.has('Very Poor')) categoryExpressions.push(`NOT (${fieldName} >= 1 AND ${fieldName} < 35)`);
            break;
          case 'distress':
            fieldName = 'TX_DISTRESS_SCORE';
            if (!visibleCategories.has('Invalid')) categoryExpressions.push(`NOT (${fieldName} < 1)`);
            if (!visibleCategories.has('Very Good')) categoryExpressions.push(`NOT (${fieldName} >= 90)`);
            if (!visibleCategories.has('Good')) categoryExpressions.push(`NOT (${fieldName} >= 80 AND ${fieldName} < 90)`);
            if (!visibleCategories.has('Fair')) categoryExpressions.push(`NOT (${fieldName} >= 70 AND ${fieldName} < 80)`);
            if (!visibleCategories.has('Poor')) categoryExpressions.push(`NOT (${fieldName} >= 60 AND ${fieldName} < 70)`);
            if (!visibleCategories.has('Very Poor')) categoryExpressions.push(`NOT (${fieldName} >= 1 AND ${fieldName} < 60)`);
            break;
          case 'ride':
            fieldName = 'TX_RIDE_SCORE';
            if (!visibleCategories.has('Invalid')) categoryExpressions.push(`NOT (${fieldName} < 0.1)`);
            if (!visibleCategories.has('Very Good')) categoryExpressions.push(`NOT (${fieldName} >= 4)`);
            if (!visibleCategories.has('Good')) categoryExpressions.push(`NOT (${fieldName} >= 3 AND ${fieldName} < 4)`);
            if (!visibleCategories.has('Fair')) categoryExpressions.push(`NOT (${fieldName} >= 2 AND ${fieldName} < 3)`);
            if (!visibleCategories.has('Poor')) categoryExpressions.push(`NOT (${fieldName} >= 1 AND ${fieldName} < 2)`);
            if (!visibleCategories.has('Very Poor')) categoryExpressions.push(`NOT (${fieldName} >= 0.1 AND ${fieldName} < 1)`);
            break;
          case 'aadt':
            fieldName = 'TX_AADT_CURRENT';
            if (!visibleCategories.has('Very Low')) categoryExpressions.push(`NOT (${fieldName} <= 6420)`);
            if (!visibleCategories.has('Low')) categoryExpressions.push(`NOT (${fieldName} > 6420 AND ${fieldName} <= 13380)`);
            if (!visibleCategories.has('Medium')) categoryExpressions.push(`NOT (${fieldName} > 13380 AND ${fieldName} <= 27000)`);
            if (!visibleCategories.has('High')) categoryExpressions.push(`NOT (${fieldName} > 27000 AND ${fieldName} <= 50000)`);
            if (!visibleCategories.has('Very High')) categoryExpressions.push(`NOT (${fieldName} > 50000)`);
            break;
        }

        if (categoryExpressions.length > 0) {
          pmisLayerRef.current.definitionExpression = categoryExpressions.join(' AND ');
        }
      }
    }
  }, [visibleCategories, scoreType]);

  return (
    <>
      <div
        ref={mapRef}
        style={{
          width: '100%',
          height: typeof height === 'number' ? `${height}px` : (height || '93vh'),
        }}
      />
    </>
  );
};

export default MapComponent;
