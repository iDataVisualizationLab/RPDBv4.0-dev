import GeoJSONLayer from "@arcgis/core/layers/GeoJSONLayer";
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

export function createYearLayerManager(
  mapView: __esri.MapView,
  baseLayerTemplate: __esri.GeoJSONLayer
): YearLayerManager {

  const yearLayers = new Map<number, __esri.GeoJSONLayer>();
  let currentYear: number | null = null;
  let isTransitioning = false;
  let animationFrameId: number | null = null;

  /* ============================================================
     Lazy load a single year (only when needed)
  ============================================================ */

  async function loadYearLayer(year: number): Promise<__esri.GeoJSONLayer> {

    if (yearLayers.has(year)) {
      return yearLayers.get(year)!;
    }

    const layer = new GeoJSONLayer({
      id: `pmis-geojson-${year}`,
      title: `PMIS Data ${year}`,
      url: `${API_BASE}/db/pmis/pmis_geojson_by_year?year=${year}&resource_id=1`,
      popupTemplate: baseLayerTemplate.popupTemplate,
      outFields: ["*"],
      renderer: baseLayerTemplate.renderer,
      visible: false,
      opacity: 0,
    });

    mapView.map.add(layer);
    await layer.when();

    yearLayers.set(year, layer);
    return layer;
  }

  /* ============================================================
     Fade transition between years
  ============================================================ */

  async function transitionToYear(
    targetYear: number,
    duration: number = 600
  ): Promise<void> {

    if (isTransitioning) return;
    if (currentYear === targetYear) return;

    isTransitioning = true;

    const targetLayer = await loadYearLayer(targetYear);

    let currentLayer: __esri.GeoJSONLayer | null = null;
    if (currentYear !== null && yearLayers.has(currentYear)) {
      currentLayer = yearLayers.get(currentYear)!;
    }

    targetLayer.visible = true;
    targetLayer.opacity = 0;

    const startTime = performance.now();

    return new Promise<void>((resolve) => {

      function animate(now: number) {

        const progress = Math.min((now - startTime) / duration, 1);

        if (currentLayer) {
          currentLayer.opacity = 1 - progress;
        }

        targetLayer.opacity = progress;

        if (progress < 1) {
          animationFrameId = requestAnimationFrame(animate);
        } else {

          if (currentLayer) {
            currentLayer.visible = false;
            currentLayer.opacity = 0;
          }

          targetLayer.opacity = 1;
          currentYear = targetYear;
          isTransitioning = false;
          animationFrameId = null;

          resolve();
        }
      }

      animationFrameId = requestAnimationFrame(animate);
    });
  }

  /* ============================================================
     Definition Expression Builder (FIXED TS ERROR)
  ============================================================ */

  function buildDefinitionExpression(
    visibleCategories: Set<string>,
    scoreType: string
  ): string {

    let fieldName = "";
    const expressions: string[] = [];

    switch (scoreType) {

      case "condition":
        fieldName = "TX_CONDITION_SCORE";
        if (!visibleCategories.has("Invalid")) expressions.push(`NOT (${fieldName} < 1)`);
        if (!visibleCategories.has("Very Good")) expressions.push(`NOT (${fieldName} >= 90)`);
        if (!visibleCategories.has("Good")) expressions.push(`NOT (${fieldName} >= 70 AND ${fieldName} < 90)`);
        if (!visibleCategories.has("Fair")) expressions.push(`NOT (${fieldName} >= 50 AND ${fieldName} < 70)`);
        if (!visibleCategories.has("Poor")) expressions.push(`NOT (${fieldName} >= 35 AND ${fieldName} < 50)`);
        if (!visibleCategories.has("Very Poor")) expressions.push(`NOT (${fieldName} >= 1 AND ${fieldName} < 35)`);
        break;

      case "distress":
        fieldName = "TX_DISTRESS_SCORE";
        if (!visibleCategories.has("Invalid")) expressions.push(`NOT (${fieldName} < 1)`);
        if (!visibleCategories.has("Very Good")) expressions.push(`NOT (${fieldName} >= 90)`);
        if (!visibleCategories.has("Good")) expressions.push(`NOT (${fieldName} >= 80 AND ${fieldName} < 90)`);
        if (!visibleCategories.has("Fair")) expressions.push(`NOT (${fieldName} >= 70 AND ${fieldName} < 80)`);
        if (!visibleCategories.has("Poor")) expressions.push(`NOT (${fieldName} >= 60 AND ${fieldName} < 70)`);
        if (!visibleCategories.has("Very Poor")) expressions.push(`NOT (${fieldName} >= 1 AND ${fieldName} < 60)`);
        break;

      case "ride":
        fieldName = "TX_RIDE_SCORE";
        if (!visibleCategories.has("Invalid")) expressions.push(`NOT (${fieldName} < 0.1)`);
        if (!visibleCategories.has("Very Good")) expressions.push(`NOT (${fieldName} >= 4)`);
        if (!visibleCategories.has("Good")) expressions.push(`NOT (${fieldName} >= 3 AND ${fieldName} < 4)`);
        if (!visibleCategories.has("Fair")) expressions.push(`NOT (${fieldName} >= 2 AND ${fieldName} < 3)`);
        if (!visibleCategories.has("Poor")) expressions.push(`NOT (${fieldName} >= 1 AND ${fieldName} < 2)`);
        if (!visibleCategories.has("Very Poor")) expressions.push(`NOT (${fieldName} >= 0.1 AND ${fieldName} < 1)`);
        break;

      case "aadt":
        fieldName = "TX_AADT_CURRENT";
        if (!visibleCategories.has("Very Low")) expressions.push(`NOT (${fieldName} <= 6420)`);
        if (!visibleCategories.has("Low")) expressions.push(`NOT (${fieldName} > 6420 AND ${fieldName} <= 13380)`);
        if (!visibleCategories.has("Medium")) expressions.push(`NOT (${fieldName} > 13380 AND ${fieldName} <= 27000)`);
        if (!visibleCategories.has("High")) expressions.push(`NOT (${fieldName} > 27000 AND ${fieldName} <= 50000)`);
        if (!visibleCategories.has("Very High")) expressions.push(`NOT (${fieldName} > 50000)`);
        break;

      default:
        return "1=1";
    }

    return expressions.length === 0 ? "1=1" : expressions.join(" AND ");
  }

  /* ============================================================
     Public API
  ============================================================ */

  function updateRenderer(renderer: any) {
    yearLayers.forEach(layer => {
      layer.renderer = renderer;
      layer.refresh();
    });
  }

  function updateFilter(visibleCategories: Set<string>, scoreType: string) {
    const expression = buildDefinitionExpression(visibleCategories, scoreType);
    yearLayers.forEach(layer => {
      layer.definitionExpression = expression;
    });
  }

  function setVisibility(visible: boolean) {
    if (currentYear !== null && yearLayers.has(currentYear)) {
      yearLayers.get(currentYear)!.visible = visible;
    }
  }

  function getCurrentYear() {
    return currentYear;
  }

  function cleanup() {

    if (animationFrameId !== null) {
      cancelAnimationFrame(animationFrameId);
    }

    yearLayers.forEach(layer => {
      mapView.map.remove(layer);
    });

    yearLayers.clear();
    currentYear = null;
    isTransitioning = false;
  }

  // preloadYears kept for compatibility but no-op
  async function preloadYears(): Promise<void> {
    return;
  }

  return {
    preloadYears,
    transitionToYear,
    getCurrentYear,
    setVisibility,
    updateRenderer,
    updateFilter,
    cleanup
  };
}