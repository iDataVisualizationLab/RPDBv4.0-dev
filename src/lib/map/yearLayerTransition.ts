import GeoJSONLayer from "@arcgis/core/layers/GeoJSONLayer";
import { routePublic } from "@/config";
import { API_BASE } from "../api";

export interface YearLayerManager {
  preloadYears: (years: number[], baseLayer: __esri.GeoJSONLayer) => Promise<void>;
  transitionToYear: (year: number, duration?: number) => Promise<void>;
  getCurrentYear: () => number | null;
  setVisibility: (visible: boolean) => void;
  updateRenderer: (renderer: any) => void;
  updateFilter: (visibleCategories: Set<string>, scoreType: string) => void;
  cleanup: () => void;
}

interface PreloadedLayer {
  year: number;
  layer: __esri.GeoJSONLayer;
  loaded: boolean;
}

/**
 * Creates a manager for PMIS year layers with preloading and fade transitions.
 * All year data is preloaded on initialization, and transitions use opacity animation.
 */
export function createYearLayerManager(
  mapView: __esri.MapView,
  baseLayer: __esri.GeoJSONLayer
): YearLayerManager {
  const preloadedLayers: Map<number, PreloadedLayer> = new Map();
  let currentYear: number | null = null;
  let animationFrameId: number | null = null;
  let isTransitioning = false;

  /**
   * Preload all year layers as hidden GeoJSON layers
   */
  async function preloadYears(years: number[], baseLayerTemplate: __esri.GeoJSONLayer): Promise<void> {
    console.log(`Preloading ${years.length} year layers...`);

    for (const year of years) {
      try {
        // Create a hidden layer for each year
        const yearLayer = new GeoJSONLayer({
          id: `pmis-geojson-${year}`,
          title: `PMIS Data ${year}`,
          url: `${routePublic}/files/results_dfo_highway/pmis_lines_${year}.geojson`,
          // url: `${API_BASE}/db/pmis/pmis_geojson_by_year?year=${year}&resource_id=1`,
          popupTemplate: (baseLayerTemplate as any).popupTemplate,
          outFields: ['*'],
          renderer: (baseLayerTemplate as any).renderer,
          visible: false,
          opacity: 0, // Start invisible
        });

        // Add to map (hidden)
        mapView.map.add(yearLayer);

        // Store reference
        preloadedLayers.set(year, {
          year,
          layer: yearLayer,
          loaded: false,
        });

        // Wait for layer to load
        yearLayer.when(() => {
          const preloaded = preloadedLayers.get(year);
          if (preloaded) {
            preloaded.loaded = true;
            console.log(`Year ${year} layer loaded`);
          }
        }).catch((error) => {
          console.error(`Failed to load year ${year}:`, error);
        });
      } catch (error) {
        console.error(`Error creating layer for year ${year}:`, error);
      }
    }

    console.log(`All year layers added to map (preloading in background)`);
  }

  /**
   * Transition from current year to target year with fade animation
   */
  async function transitionToYear(targetYear: number, duration: number = 600): Promise<void> {
    if (isTransitioning) {
      console.warn("Transition already in progress");
      return;
    }

    const targetLayerData = preloadedLayers.get(targetYear);
    if (!targetLayerData) {
      console.error(`Year ${targetYear} not preloaded`);
      return;
    }

    const { layer: targetLayer } = targetLayerData;

    // Find current visible layer
    let currentLayer: __esri.GeoJSONLayer | null = null;
    if (currentYear !== null) {
      const currentLayerData = preloadedLayers.get(currentYear);
      if (currentLayerData) {
        currentLayer = currentLayerData.layer;
      }
    }

    // If same year, do nothing
    if (currentYear === targetYear && currentLayer) {
      return;
    }

    isTransitioning = true;

    return new Promise<void>((resolve) => {
      const startTime = performance.now();

      // Make target layer visible but transparent
      targetLayer.visible = true;
      targetLayer.opacity = 0;

      // Ensure layers are in correct order (PMIS layers on top)
      try {
        const mapLayers = (mapView.map as any).layers;
        const pmisLayerIndex = mapLayers.length - 1;
        (mapView.map as any).reorder(targetLayer, pmisLayerIndex);
      } catch (error) {
        console.warn("Could not reorder layers:", error);
      }

      function animate(currentTime: number) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);

        // Easing function (ease-in-out)
        const eased = progress < 0.5
          ? 2 * progress * progress
          : 1 - Math.pow(-2 * progress + 2, 2) / 2;

        // Fade out current layer
        if (currentLayer) {
          currentLayer.opacity = 1 - eased;
        }

        // Fade in target layer
        targetLayer.opacity = eased;

        if (progress < 1) {
          animationFrameId = requestAnimationFrame(animate);
        } else {
          // Animation complete
          if (currentLayer) {
            currentLayer.visible = false;
            currentLayer.opacity = 0;
          }
          targetLayer.opacity = 1;

          currentYear = targetYear;
          isTransitioning = false;
          animationFrameId = null;

          console.log(`Transition to year ${targetYear} complete`);
          resolve();
        }
      }

      animationFrameId = requestAnimationFrame(animate);
    });
  }

  /**
   * Get the currently displayed year
   */
  function getCurrentYear(): number | null {
    return currentYear;
  }

  /**
   * Set visibility of the current year layer
   */
  function setVisibility(visible: boolean) {
    if (currentYear === null) {
      console.warn("No current year layer to toggle visibility");
      return;
    }

    const currentLayerData = preloadedLayers.get(currentYear);
    if (currentLayerData) {
      currentLayerData.layer.visible = visible;
      // Also set opacity to match visibility state
      if (!visible) {
        currentLayerData.layer.opacity = 0;
      } else if (currentLayerData.layer.opacity === 0) {
        currentLayerData.layer.opacity = 1;
      }
      console.log(`Year ${currentYear} layer visibility set to ${visible}`);
    }
  }

  /**
   * Update the renderer for all preloaded year layers
   */
  function updateRenderer(renderer: any) {
    console.log(`Updating renderer for ${preloadedLayers.size} year layers`);
    preloadedLayers.forEach(({ layer }) => {
      try {
        (layer as any).renderer = renderer;
        layer.refresh();
      } catch (error) {
        console.warn("Error updating renderer for layer:", error);
      }
    });
    console.log("All year layer renderers updated");
  }

  /**
   * Update the definition expression filter based on visible categories
   * This allows showing/hiding specific score categories on the map
   */
  function updateFilter(visibleCategories: Set<string>, scoreType: string) {
    console.log(`Updating filter for ${preloadedLayers.size} year layers, visible categories:`, Array.from(visibleCategories));

    // Build a definition expression that filters based on the score type and visible categories
    // We need to create an expression that matches the renderer's valueExpression logic
    let definitionExpression = "1=1"; // Default: show all

    // Get the field name based on score type
    let fieldName: string;
    let categoryExpressions: string[] = [];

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
      default:
        return; // Unknown score type, don't filter
    }

    // If all categories are visible, use default expression
    if (categoryExpressions.length === 0) {
      definitionExpression = "1=1";
    } else {
      // Combine all exclusion expressions
      definitionExpression = categoryExpressions.join(' AND ');
    }

    console.log(`Definition expression: ${definitionExpression}`);

    preloadedLayers.forEach(({ layer }) => {
      try {
        layer.definitionExpression = definitionExpression;
      } catch (error) {
        console.warn("Error updating filter for layer:", error);
      }
    });
    console.log("All year layer filters updated");
  }

  /**
   * Clean up all preloaded layers and stop any ongoing animation
   */
  function cleanup() {
    // Stop any ongoing animation
    if (animationFrameId !== null) {
      cancelAnimationFrame(animationFrameId);
      animationFrameId = null;
    }

    // Remove all preloaded layers from map
    preloadedLayers.forEach(({ layer }) => {
      try {
        mapView.map.remove(layer);
      } catch (error) {
        console.warn("Error removing layer:", error);
      }
    });

    preloadedLayers.clear();
    currentYear = null;
    isTransitioning = false;

    console.log("Year layer manager cleaned up");
  }

  return {
    preloadYears,
    transitionToYear,
    getCurrentYear,
    setVisibility,
    updateRenderer,
    updateFilter,
    cleanup,
  };
}
