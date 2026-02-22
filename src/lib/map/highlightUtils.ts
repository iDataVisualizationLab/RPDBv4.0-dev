import GraphicsLayer from "@arcgis/core/layers/GraphicsLayer";
import Graphic from "@arcgis/core/Graphic";
import type MapView from "@arcgis/core/views/MapView";
import type { ScoreType } from "./renderers";

// Shared highlight configuration
export const HIGHLIGHT_CONFIG = {
  layerId: "unified-highlight-layer",
  widths: { outline: 10, glow: 5.5, main: 7 },
};

// Get the attribute field name for a given score type
export const getScoreAttributeField = (scoreType: ScoreType): string => {
  switch (scoreType) {
    case 'condition': return 'TX_CONDITION_SCORE';
    case 'distress': return 'TX_DISTRESS_SCORE';
    case 'ride': return 'TX_RIDE_SCORE';
    case 'aadt': return 'TX_AADT_CURRENT';
    default: return 'TX_CONDITION_SCORE';
  }
};

// Get category from score based on score type
export const getCategoryFromScore = (score: number, scoreType: ScoreType = 'condition'): string => {
  if (scoreType === 'aadt') {
    if (score > 50000) return "Very High";
    if (score > 27000) return "High";
    if (score > 13380) return "Medium";
    if (score > 6420) return "Low";
    return "Very Low";
  } else if (scoreType === 'distress') {
    if (score < 1) return "Invalid";
    if (score >= 90) return "Very Good";
    if (score >= 80) return "Good";
    if (score >= 70) return "Fair";
    if (score >= 60) return "Poor";
    return "Very Poor";
  } else if (scoreType === 'ride') {
    if (score < 0.1) return "Invalid";
    if (score >= 4) return "Very Good";
    if (score >= 3) return "Good";
    if (score >= 2) return "Fair";
    if (score >= 1) return "Poor";
    return "Very Poor";
  } else {
    // condition (default)
    if (score >= 90) return "Very Good";
    if (score >= 70) return "Good";
    if (score >= 50) return "Fair";
    if (score >= 35) return "Poor";
    if (score >= 1) return "Very Poor";
    return "Invalid";
  }
};

// Get color from score based on score type
export const getColorFromScore = (score: number, scoreType: ScoreType = 'condition'): [number, number, number, number] => {
  const category = getCategoryFromScore(score, scoreType);

  if (scoreType === 'aadt') {
    // AADT uses blue color scheme
    switch (category) {
      case "Very Low": return [198, 219, 239, 1];  // Light blue
      case "Low": return [107, 174, 214, 1];       // Medium blue
      case "Medium": return [33, 113, 181, 1];     // Dark blue
      case "High": return [8, 81, 156, 1];         // Very dark blue
      case "Very High": return [8, 48, 107, 1];    // Extremely dark blue
      default: return [107, 174, 214, 1];
    }
  } else {
    // condition, distress, ride use the same color scheme
    switch (category) {
      case "Very Good": return [21, 128, 61, 1];   // Dark Green
      case "Good": return [34, 197, 94, 1];        // Green
      case "Fair": return [234, 179, 8, 1];        // Yellow
      case "Poor": return [249, 115, 22, 1];       // Orange
      case "Very Poor": return [239, 68, 68, 1];   // Red
      case "Invalid": return [200, 200, 200, 1];   // Gray
      default: return [200, 200, 200, 1];
    }
  }
};

// Ensure highlight layer exists on the map
export const ensureHighlightLayer = (view: MapView, layerId: string = HIGHLIGHT_CONFIG.layerId): GraphicsLayer => {
  let hl = view.map.findLayerById(layerId) as GraphicsLayer;
  if (!hl) {
    hl = new GraphicsLayer({ id: layerId });
    view.map.add(hl);
  }
  return hl;
};

// Draw highlighted features with 3-layer approach (black outline, white glow, colored main)
export const drawHighlightedFeatures = (
  view: MapView,
  features: any[],
  visibleCategories?: Set<string>,
  layerId: string = HIGHLIGHT_CONFIG.layerId,
  widths: { outline?: number; glow?: number; main?: number } = HIGHLIGHT_CONFIG.widths,
  scoreType: ScoreType = 'condition'
): void => {
  if (!view || !view.map) return;

  const hl = ensureHighlightLayer(view, layerId);
  hl.removeAll();

  // Ensure highlight layer is always on top
  try {
    const mapLayers = (view.map as any).layers;
    const topIndex = mapLayers.length - 1;
    (view.map as any).reorder(hl, topIndex);
  } catch (error) {
    console.warn("Could not reorder highlight layer:", error);
  }

  // Get the correct default categories based on score type
  const allCategories = scoreType === 'aadt'
    ? new Set(["Very Low", "Low", "Medium", "High", "Very High"])
    : new Set(["Very Good", "Good", "Fair", "Poor", "Very Poor", "Invalid"]);
  const cats = visibleCategories || allCategories;

  // Get the correct attribute field for this score type
  const attributeField = getScoreAttributeField(scoreType);

  features.forEach((feature) => {
    const score = Number(feature.attributes?.[attributeField] ?? 0);
    const category = getCategoryFromScore(score, scoreType);

    // Skip if category is not visible
    if (!cats.has(category)) return;

    const color = getColorFromScore(score, scoreType);

    // Layer 1: Black outline
    hl.add(
      new Graphic({
        geometry: feature.geometry,
        symbol: {
          type: "simple-line",
          color: [0, 0, 0, 1],
          width: widths.outline ?? 10,
          cap: "round",
          join: "round",
        } as any,
      })
    );

    // Layer 2: White glow
    hl.add(
      new Graphic({
        geometry: feature.geometry,
        symbol: {
          type: "simple-line",
          color: [255, 255, 255, 0.5],
          width: widths.glow ?? 5.5,
        } as any,
      })
    );

    // Layer 3: Colored main line
    hl.add(
      new Graphic({
        geometry: feature.geometry,
        symbol: {
          type: "simple-line",
          color,
          width: widths.main ?? 7,
          cap: "round",
          join: "round",
        } as any,
        attributes: feature.attributes,
      })
    );
  });
};

// Clear highlight layer
export const clearHighlightLayer = (view: MapView, layerId: string = HIGHLIGHT_CONFIG.layerId): void => {
  if (!view || !view.map) return;
  const hl = view.map.findLayerById(layerId) as GraphicsLayer;
  if (hl) hl.removeAll();
};

// Global state for highlighted features (allows rebuilding when visibility changes)
let _highlightedFeatures: any[] = [];
let _highlightView: MapView | null = null;
let _highlightLayerId: string = HIGHLIGHT_CONFIG.layerId;
let _highlightScoreType: ScoreType = 'condition';

export const setHighlightedFeatures = (view: MapView, features: any[], layerId?: string, scoreType?: ScoreType): void => {
  _highlightedFeatures = features;
  _highlightView = view;
  _highlightLayerId = layerId || HIGHLIGHT_CONFIG.layerId;
  if (scoreType) _highlightScoreType = scoreType;
};

export const getHighlightedFeatures = (): any[] => _highlightedFeatures;

export const getHighlightScoreType = (): ScoreType => _highlightScoreType;

export const setHighlightScoreType = (scoreType: ScoreType): void => {
  _highlightScoreType = scoreType;
};

export const rebuildHighlightWithVisibility = (visibleCategories: Set<string>, scoreType?: ScoreType): void => {
  if (_highlightView && _highlightedFeatures.length > 0) {
    const st = scoreType || _highlightScoreType;
    drawHighlightedFeatures(_highlightView, _highlightedFeatures, visibleCategories, _highlightLayerId, HIGHLIGHT_CONFIG.widths, st);
  }
};

export const clearHighlightState = (): void => {
  _highlightedFeatures = [];
  _highlightView = null;
  _highlightScoreType = 'condition';
};
