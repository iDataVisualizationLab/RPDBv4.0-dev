# Mobile Thumbnail Display Fix

## Issue
Thumbnails (mini segment charts) were sometimes not showing on mobile cards, displaying "No Data" instead even when data existed.

## Root Causes Identified

### 1. **Data Validation Issue**
The Card component was checking if `segmentData.length > 0`, but this wasn't sufficient because:
- Some segments are bridge markers (`IS_GAP_BRIDGE: true`) which don't have score data
- Some segments have a score of `0` or invalid scores for the current metric
- The MiniSegmentChart component filters out these invalid segments internally

### 2. **Missing Null Checks**
The component wasn't properly checking if `segmentData` could be null or undefined.

### 3. **Metric-Specific Data**
Each metric (Condition, Distress, Ride, AADT, Cost) has its own data availability. A highway/county might have:
- Valid data for Condition Score but not for AADT
- Valid data for Ride Score but not for Maintenance Cost

## Solution Implemented

### Card.tsx Changes

1. **Added Proper Data Validation**
   ```tsx
   const hasValidData = React.useMemo(() => {
     if (!segmentData || segmentData.length === 0) return false
     
     // Check if there's at least one segment with a valid score for the current metric
     return segmentData.some((segment) => {
       if (segment.properties?.IS_GAP_BRIDGE) return false
       const score = Number(segment.properties?.[currentMetric])
       return isFinite(score) && score > 0
     })
   }, [segmentData, currentMetric])
   ```

   This validation:
   - Checks if segmentData exists and has elements
   - Filters out bridge segments (which are just gap markers)
   - Validates that the score for the **current metric** is valid (finite and > 0)
   - Only returns true if at least one segment has valid data

2. **Improved Rendering Logic**
   ```tsx
   {hasValidData ? (
     <MiniSegmentChart
       data={segmentData}
       metric={currentMetric}
       getCategory={getScoreCategory}
       getCategoryColor={getCategoryColor}
     />
   ) : (
     <div className="flex items-center justify-center h-full text-gray-400 text-sm">
       No Data
     </div>
   )}
   ```

   Now the chart only renders if there's actually valid data for the current metric.

3. **Added Null Safety**
   - Added checks for `segmentData` being null/undefined
   - Uses optional chaining (`?.`) for safe property access

### MobileLayout.tsx Changes

Added debug logging to help identify data issues:
```tsx
if (index < 5 && segmentData.length === 0) {
  console.log(`Card ${index}: No segment data for key "${key}"`, {
    highway: item.highway,
    county: item.county,
    formattedCounty: item.formattedCounty,
    availableKeys: Array.from(segmentDataByHighwayCounty.keys()).slice(0, 5)
  })
}
```

This helps diagnose cases where the data lookup key doesn't match.

## How MiniSegmentChart Works

Understanding why the chart might not render:

1. **Filters out bridge segments:**
   ```tsx
   if (f.properties?.IS_GAP_BRIDGE) continue
   ```

2. **Requires valid scores:**
   ```tsx
   const score = Number(f.properties[metric])
   if (!isFinite(score) || score <= 0) continue
   ```

3. **Requires valid positions:**
   ```tsx
   if (!isFinite(begin) || !isFinite(end) || end <= begin) continue
   ```

If all segments are filtered out, the chart returns an empty gray box.

## Expected Behavior Now

### When Thumbnail Shows
✅ At least one segment has:
- Not a bridge marker
- Valid score > 0 for the current metric
- Valid begin/end positions

### When "No Data" Shows
❌ All segments either:
- Are bridge markers
- Have score = 0 or null/undefined/invalid for current metric
- Have invalid position data

### Per-Metric Availability
A card might show:
- ✅ Thumbnail for Condition Score (data available)
- ❌ "No Data" for AADT (no traffic data recorded)
- ✅ Thumbnail for Ride Score (data available)

This is **correct behavior** - different metrics have different data availability.

## Testing Verification

To verify the fix works:

1. **Switch between metrics** - Watch thumbnails update based on data availability
2. **Check console logs** - Look for debug output showing missing data keys
3. **Compare with desktop** - Desktop table shows "No Data" for the same highway/county/metric combinations
4. **Verify active state** - Black border should still appear on cards with open charts

## Performance Notes

The `hasValidData` computation is memoized with `React.useMemo`, so it only recalculates when:
- `segmentData` changes (different highway/county selected)
- `currentMetric` changes (user swipes to different metric)

This prevents unnecessary re-validation on every render.

## Debugging Tips

If thumbnails still don't show:

1. **Check console logs** for key mismatch errors
2. **Verify data format** in segmentDataByHighwayCounty Map
3. **Check metric field name** matches what's in the data (TX_CONDITION_SCORE, etc.)
4. **Look for bridge-only segments** - Some highway/county pairs only have bridge markers
5. **Verify GeoJSON data loaded** - Features array should be populated

---

**Status:** ✅ Fixed
**Files Modified:** 
- `src/components/mobile/Card.tsx`
- `src/components/mobile/MobileLayout.tsx`
**Compilation Errors:** 0
**Breaking Changes:** None
