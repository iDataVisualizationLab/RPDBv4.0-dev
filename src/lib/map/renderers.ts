/**
 * Renderer utility functions for different PMIS score types
 * Color schemes match ScoreGauge.tsx categories
 */

export type ScoreType = 'condition' | 'distress' | 'ride' | 'aadt';

export interface RendererConfig {
  type: 'unique-value';
  valueExpression: string;
  valueExpressionTitle: string;
  uniqueValueInfos: Array<{
    value: string;
    label: string;
    symbol: {
      type: 'simple-line';
      color: string | number[];
      width: number;
    };
  }>;
}

/**
 * Get the color for a given category, matching ScoreGauge.tsx
 */
export const getCategoryColor = (category: string, scoreType: ScoreType): string => {
  if (category === "Invalid") {
    return "rgb(128, 128, 128)"; // Gray
  }

  if (scoreType === "aadt") {
    switch (category) {
      case "Very Low":
        return "rgb(198, 219, 239)"; // Light blue
      case "Low":
        return "rgb(107, 174, 214)"; // Medium blue
      case "Medium":
        return "rgb(33, 113, 181)"; // Dark blue
      case "High":
        return "rgb(8, 81, 156)"; // Very dark blue
      case "Very High":
        return "rgb(8, 48, 107)"; // Extremely dark blue
      default:
        return "rgb(107, 174, 214)"; // Default blue
    }
  } else {
    // condition, distress, ride scores use the same color scheme
    switch (category) {
      case "Very Poor":
        return "rgb(239, 68, 68)";
      case "Poor":
        return "rgb(249, 115, 22)";
      case "Fair":
        return "rgb(234, 179, 8)";
      case "Good":
        return "rgb(34, 197, 94)";
      case "Very Good":
        return "rgb(21, 128, 61)";
      case "Invalid":
        return "rgb(200, 200, 200)";
      default:
        return "rgb(75, 85, 99)";
    }
  }
};

/**
 * Create a renderer for condition scores (TX_CONDITION_SCORE)
 */
export const createConditionRenderer = (lineWidth: number = 2, opacity: number = 0.9): RendererConfig => {
  return {
    type: "unique-value",
    valueExpression: `
      var s = $feature.TX_CONDITION_SCORE;
      if (s < 1) return 'Invalid';
      if (s >= 90) return 'Very Good';
      if (s >= 70) return 'Good';
      if (s >= 50) return 'Fair';
      if (s >= 35) return 'Poor';
      return 'Very Poor';
    `,
    valueExpressionTitle: "Condition Category",
    uniqueValueInfos: [
      { value: "Invalid",   label: "Invalid (< 1)",    symbol: { type: "simple-line", color: `rgba(200, 200, 200, ${opacity})`, width: lineWidth } },
      { value: "Very Poor", label: "Very Poor (1-34)",  symbol: { type: "simple-line", color: `rgba(239, 68, 68, ${opacity})`, width: lineWidth } },
      { value: "Poor",      label: "Poor (35-49)",       symbol: { type: "simple-line", color: `rgba(249, 115, 22, ${opacity})`, width: lineWidth } },
      { value: "Fair",      label: "Fair (50-69)",       symbol: { type: "simple-line", color: `rgba(234, 179, 8, ${opacity})`, width: lineWidth } },
      { value: "Good",      label: "Good (70-89)",       symbol: { type: "simple-line", color: `rgba(34, 197, 94, ${opacity})`, width: lineWidth } },
      { value: "Very Good", label: "Very Good (>= 90)",  symbol: { type: "simple-line", color: `rgba(21, 128, 61, ${opacity})`, width: lineWidth } },
    ],
  };
};

/**
 * Create a renderer for distress scores (TX_DISTRESS_SCORE)
 */
export const createDistressRenderer = (lineWidth: number = 2, opacity: number = 0.9): RendererConfig => {
  return {
    type: "unique-value",
    valueExpression: `
      var s = $feature.TX_DISTRESS_SCORE;
      if (s < 1) return 'Invalid';
      if (s >= 90) return 'Very Good';
      if (s >= 80) return 'Good';
      if (s >= 70) return 'Fair';
      if (s >= 60) return 'Poor';
      return 'Very Poor';
    `,
    valueExpressionTitle: "Distress Category",
    uniqueValueInfos: [
      { value: "Invalid",   label: "Invalid (< 1)",    symbol: { type: "simple-line", color: `rgba(200, 200, 200, ${opacity})`, width: lineWidth } },
      { value: "Very Poor", label: "Very Poor (1-59)",  symbol: { type: "simple-line", color: `rgba(239, 68, 68, ${opacity})`, width: lineWidth } },
      { value: "Poor",      label: "Poor (60-69)",       symbol: { type: "simple-line", color: `rgba(249, 115, 22, ${opacity})`, width: lineWidth } },
      { value: "Fair",      label: "Fair (70-79)",       symbol: { type: "simple-line", color: `rgba(234, 179, 8, ${opacity})`, width: lineWidth } },
      { value: "Good",      label: "Good (80-89)",       symbol: { type: "simple-line", color: `rgba(34, 197, 94, ${opacity})`, width: lineWidth } },
      { value: "Very Good", label: "Very Good (>= 90)",  symbol: { type: "simple-line", color: `rgba(21, 128, 61, ${opacity})`, width: lineWidth } },
    ],
  };
};

/**
 * Create a renderer for ride scores (TX_RIDE_SCORE)
 */
export const createRideRenderer = (lineWidth: number = 2, opacity: number = 0.9): RendererConfig => {
  return {
    type: "unique-value",
    valueExpression: `
      var s = $feature.TX_RIDE_SCORE;
      if (s < 0.1) return 'Invalid';
      if (s >= 4) return 'Very Good';
      if (s >= 3) return 'Good';
      if (s >= 2) return 'Fair';
      if (s >= 1) return 'Poor';
      return 'Very Poor';
    `,
    valueExpressionTitle: "Ride Category",
    uniqueValueInfos: [
      { value: "Invalid",   label: "Invalid (< 0.1)",    symbol: { type: "simple-line", color: `rgba(200, 200, 200, ${opacity})`, width: lineWidth } },
      { value: "Very Poor", label: "Very Poor (0.1-0.99)",  symbol: { type: "simple-line", color: `rgba(239, 68, 68, ${opacity})`, width: lineWidth } },
      { value: "Poor",      label: "Poor (1-1.99)",       symbol: { type: "simple-line", color: `rgba(249, 115, 22, ${opacity})`, width: lineWidth } },
      { value: "Fair",      label: "Fair (2-2.99)",       symbol: { type: "simple-line", color: `rgba(234, 179, 8, ${opacity})`, width: lineWidth } },
      { value: "Good",      label: "Good (3-3.99)",       symbol: { type: "simple-line", color: `rgba(34, 197, 94, ${opacity})`, width: lineWidth } },
      { value: "Very Good", label: "Very Good (>= 4)",  symbol: { type: "simple-line", color: `rgba(21, 128, 61, ${opacity})`, width: lineWidth } },
    ],
  };
};

/**
 * Create a renderer for AADT (TX_AADT_CURRENT)
 */
export const createAADTRenderer = (lineWidth: number = 2, opacity: number = 0.9): RendererConfig => {
  return {
    type: "unique-value",
    valueExpression: `
      var s = $feature.TX_AADT_CURRENT;
      if (s > 50000) return 'Very High';
      if (s > 27000) return 'High';
      if (s > 13380) return 'Medium';
      if (s > 6420) return 'Low';
      return 'Very Low';
    `,
    valueExpressionTitle: "Traffic Category",
    uniqueValueInfos: [
      { value: "Very Low",  label: "Very Low (<= 6420)",    symbol: { type: "simple-line", color: `rgba(198, 219, 239, ${opacity})`, width: lineWidth } },
      { value: "Low",       label: "Low (6421-13380)",      symbol: { type: "simple-line", color: `rgba(107, 174, 214, ${opacity})`, width: lineWidth } },
      { value: "Medium",    label: "Medium (13381-27000)",  symbol: { type: "simple-line", color: `rgba(33, 113, 181, ${opacity})`, width: lineWidth } },
      { value: "High",      label: "High (27001-50000)",    symbol: { type: "simple-line", color: `rgba(8, 81, 156, ${opacity})`, width: lineWidth } },
      { value: "Very High", label: "Very High (> 50000)",   symbol: { type: "simple-line", color: `rgba(8, 48, 107, ${opacity})`, width: lineWidth } },
    ],
  };
};

/**
 * Get renderer based on score type
 */
export const getRendererForScoreType = (
  scoreType: ScoreType,
  lineWidth: number = 2,
  opacity: number = 0.9
): RendererConfig => {
  switch (scoreType) {
    case 'condition':
      return createConditionRenderer(lineWidth, opacity);
    case 'distress':
      return createDistressRenderer(lineWidth, opacity);
    case 'ride':
      return createRideRenderer(lineWidth, opacity);
    case 'aadt':
      return createAADTRenderer(lineWidth, opacity);
    default:
      return createConditionRenderer(lineWidth, opacity);
  }
};

/**
 * Get legend info for a given score type
 */
export const getLegendInfo = (scoreType: ScoreType): Array<{ label: string; color: string }> => {
  if (scoreType === 'aadt') {
    return [
      { label: 'Very Low (<= 6.4K)', color: 'rgb(198, 219, 239)' },
      { label: 'Low (6.4K-13.4K)', color: 'rgb(107, 174, 214)' },
      { label: 'Medium (13.4K-27K)', color: 'rgb(33, 113, 181)' },
      { label: 'High (27K-50K)', color: 'rgb(8, 81, 156)' },
      { label: 'Very High (> 50K)', color: 'rgb(8, 48, 107)' },
    ];
  } else if (scoreType === 'ride') {
    return [
      { label: 'Very Poor (0.1-0.99)', color: 'rgb(239, 68, 68)' },
      { label: 'Poor (1-1.99)', color: 'rgb(249, 115, 22)' },
      { label: 'Fair (2-2.99)', color: 'rgb(234, 179, 8)' },
      { label: 'Good (3-3.99)', color: 'rgb(34, 197, 94)' },
      { label: 'Very Good (>= 4)', color: 'rgb(21, 128, 61)' },
      { label: 'Invalid (< 0.1)', color: 'rgb(200, 200, 200)' },
    ];
  } else if (scoreType === 'distress') {
    return [
      { label: 'Very Poor (1-59)', color: 'rgb(239, 68, 68)' },
      { label: 'Poor (60-69)', color: 'rgb(249, 115, 22)' },
      { label: 'Fair (70-79)', color: 'rgb(234, 179, 8)' },
      { label: 'Good (80-89)', color: 'rgb(34, 197, 94)' },
      { label: 'Very Good (>= 90)', color: 'rgb(21, 128, 61)' },
      { label: 'Invalid (< 1)', color: 'rgb(200, 200, 200)' },
    ];
  } else {
    // condition
    return [
      { label: 'Very Good (>= 90)', color: 'rgb(21, 128, 61)' },
      { label: 'Good (70-89)', color: 'rgb(34, 197, 94)' },
      { label: 'Fair (50-69)', color: 'rgb(234, 179, 8)' },
      { label: 'Poor (35-49)', color: 'rgb(249, 115, 22)' },
      { label: 'Very Poor (1-34)', color: 'rgb(239, 68, 68)' },
      { label: 'Invalid (< 1)', color: 'rgb(200, 200, 200)' },
    ];
  }
};

/**
 * Get human-readable label for score type
 */
export const getScoreTypeLabel = (scoreType: ScoreType): string => {
  switch (scoreType) {
    case 'condition':
      return 'Condition Score';
    case 'distress':
      return 'Distress Score';
    case 'ride':
      return 'Ride Score';
    case 'aadt':
      return 'Traffic (AADT)';
    default:
      return 'Condition Score';
  }
};

/**
 * Extract category name from legend label (e.g., "Very Good (>= 90)" -> "Very Good")
 */
export const getCategoryFromLabel = (label: string): string => {
  // Handle labels like "Very Good (>= 90)" or "Invalid (< 1)"
  const match = label.match(/^([^(]+)/);
  return match ? match[1].trim() : label;
};

/**
 * Get all valid categories for a given score type
 */
export const getCategoriesForScoreType = (scoreType: ScoreType): string[] => {
  if (scoreType === 'aadt') {
    return ['Very Low', 'Low', 'Medium', 'High', 'Very High'];
  } else {
    return ['Very Good', 'Good', 'Fair', 'Poor', 'Very Poor', 'Invalid'];
  }
};
