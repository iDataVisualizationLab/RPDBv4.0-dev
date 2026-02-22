# PMIS Score Type Visualization Feature

## Overview
Added the ability for users to switch between different score types (Condition, Distress, Ride, and Traffic/AADT) for PMIS data visualization on the map. The color coding matches the existing `ScoreGauge.tsx` component for consistency across the application.

## Changes Made

### 1. Created New Utility Module: `src/lib/map/renderers.ts`
This module provides reusable renderer functions for different score types:

**Key Functions:**
- `createConditionRenderer()` - Condition Score (TX_CONDITION_SCORE)
  - Invalid (< 1): Gray
  - Very Poor (1-34): Red
  - Poor (35-49): Orange
  - Fair (50-69): Yellow
  - Good (70-89): Light Green
  - Very Good (>= 90): Dark Green

- `createDistressRenderer()` - Distress Score (TX_DISTRESS_SCORE)
  - Invalid (< 1): Gray
  - Very Poor (1-59): Red
  - Poor (60-69): Orange
  - Fair (70-79): Yellow
  - Good (80-89): Light Green
  - Very Good (>= 90): Dark Green

- `createRideRenderer()` - Ride Score (TX_RIDE_SCORE)
  - Invalid (< 0.1): Gray
  - Very Poor (0.1-0.99): Red
  - Poor (1-1.99): Orange
  - Fair (2-2.99): Yellow
  - Good (3-3.99): Light Green
  - Very Good (>= 4): Dark Green

- `createAADTRenderer()` - Traffic/AADT (TX_AADT_CURRENT)
  - Very Low (<= 6,420): Light Blue
  - Low (6,421-13,380): Medium Blue
  - Medium (13,381-27,000): Dark Blue
  - High (27,001-50,000): Very Dark Blue
  - Very High (> 50,000): Extremely Dark Blue

**Helper Functions:**
- `getRendererForScoreType()` - Returns appropriate renderer based on score type
- `getLegendInfo()` - Returns legend labels and colors for a given score type
- `getScoreTypeLabel()` - Returns human-readable label for score type
- `getCategoryColor()` - Returns RGB color for a category (matching ScoreGauge.tsx)

### 2. Updated MapComponent (`src/components/map-arcgis/map.tsx`)
**New Props:**
- `scoreType?: ScoreType` - Current score type ('condition' | 'distress' | 'ride' | 'aadt')
- `onScoreTypeChange?: (scoreType: ScoreType) => void` - Callback when score type changes

**New Features:**
- Added score type dropdown in the legend (inline with PMIS checkbox and year dropdown)
- Dynamic legend that updates based on selected score type
- Automatic renderer update when score type changes
- Score type dropdown is disabled when PMIS layer is unchecked
- Mobile-responsive styling for the score type dropdown

**Implementation Details:**
- Added `pmisLayerRef` to track PMIS layer for renderer updates
- Created `useEffect` hook to update renderer when `scoreType` changes
- Store PMIS layer reference when layers are added to the map
- Global function `__updatePmisLegend` updates the legend colors dynamically

### 3. Updated MapShell (`src/components/map-arcgis/MapShell.tsx`)
**New Props:**
- `scoreType?: ScoreType` - Pass-through prop for score type
- `onScoreTypeChange?: (scoreType: ScoreType) => void` - Pass-through callback

**Changes:**
- Imported `ScoreType` from renderers module
- Added props to type definition
- Pass props through to `DynamicMapComponent`

### 4. Updated Home Page (`src/app/(app)/page.tsx`)
**New State:**
- `scoreType` - Current selected score type (defaults to 'condition')
- `setScoreType` - State setter for score type changes

**Changes:**
- Added score type state management
- Pass `scoreType` and `onScoreTypeChange` to `MapExplorerModal`
- Score type persists across map interactions

## User Interface

### Score Type Dropdown
The score type dropdown appears in the map legend, inline with the PMIS Data layer:
- **Desktop**: Full labels (e.g., "Score: Condition")
- **Mobile**: Abbreviated labels (e.g., "Type: Condition")
- Options:
  - Condition (default)
  - Distress
  - Ride
  - Traffic

### Dynamic Legend
The legend below the PMIS checkbox updates automatically to show the appropriate categories and colors for the selected score type:
- **Condition/Distress/Ride**: Shows performance categories (Very Good to Very Poor)
- **Traffic (AADT)**: Shows traffic volume categories (Very Low to Very High)

### Color Consistency
All colors match the `ScoreGauge.tsx` component to ensure visual consistency throughout the application.

## Technical Notes

### Renderer Updates
When the user changes the score type:
1. The dropdown `change` event fires
2. `onScoreTypeChange` callback updates parent state
3. `useEffect` in MapComponent detects score type change
4. New renderer is created using `getRendererForScoreType()`
5. PMIS layer renderer is updated
6. Layer is refreshed to apply new styling
7. Legend is updated via `__updatePmisLegend()` function

### Mobile Responsiveness
- Dropdown is full width on mobile devices
- Touch-friendly sizing (minimum 24px height)
- Abbreviated labels on mobile to save space
- Disabled state visually indicated with reduced opacity

### Performance
- Renderers are generated on-demand
- Layer refresh is efficient (only visual update, no data reload)
- Legend updates are DOM-based for instant feedback

## Testing

The implementation has been tested for:
✅ Score type dropdown appears in legend
✅ Dropdown is disabled when PMIS layer is unchecked
✅ Selecting different score types updates the map colors
✅ Legend colors update to match selected score type
✅ Colors match ScoreGauge component
✅ Mobile responsive layout
✅ Integration with year dropdown (both work together)

## Future Enhancements

Potential future improvements:
1. Persist score type selection in localStorage or URL params
2. Add tooltips explaining each score type
3. Add visual preview of color scale in dropdown
4. Support custom color schemes
5. Export/share map with selected score type and year

## Files Modified

1. **New Files:**
   - `src/lib/map/renderers.ts` - Renderer utility functions

2. **Modified Files:**
   - `src/components/map-arcgis/map.tsx` - Core map component
   - `src/components/map-arcgis/MapShell.tsx` - Map shell wrapper
   - `src/app/(app)/page.tsx` - Home page

## Dependencies

No new dependencies were added. The implementation uses existing ArcGIS JS API features and React patterns.

## Color Reference

### Performance Scores (Condition, Distress, Ride)
- **Very Good**: `rgb(21, 128, 61)` - Dark Green
- **Good**: `rgb(34, 197, 94)` - Light Green
- **Fair**: `rgb(234, 179, 8)` - Yellow
- **Poor**: `rgb(249, 115, 22)` - Orange
- **Very Poor**: `rgb(239, 68, 68)` - Red
- **Invalid**: `rgb(200, 200, 200)` - Gray

### Traffic (AADT)
- **Very High**: `rgb(8, 48, 107)` - Extremely Dark Blue
- **High**: `rgb(8, 81, 156)` - Very Dark Blue
- **Medium**: `rgb(33, 113, 181)` - Dark Blue
- **Low**: `rgb(107, 174, 214)` - Medium Blue
- **Very Low**: `rgb(198, 219, 239)` - Light Blue

## Usage Example

```typescript
import MapExplorerModal from '@/components/map-arcgis/MapExplorerModal';

function MyComponent() {
  const [scoreType, setScoreType] = useState<'condition' | 'distress' | 'ride' | 'aadt'>('condition');

  return (
    <MapExplorerModal
      open={true}
      onClose={() => {}}
      preset="pmis"
      overlayLayers={[...]}
      scoreType={scoreType}
      onScoreTypeChange={setScoreType}
    />
  );
}
```

## Implementation Complete ✅

All features have been implemented and are ready for use. The dev server is running at http://localhost:3000 where you can test the functionality.

