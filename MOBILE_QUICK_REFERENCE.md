# Mobile Layout - Quick Reference Guide

## How to Test

### 1. Test in Browser DevTools
```bash
# Start your development server
npm run dev
# or
pnpm dev

# Then:
# 1. Open browser to http://localhost:3000
# 2. Open DevTools (F12 or Cmd+Option+I on Mac)
# 3. Toggle device toolbar (Ctrl+Shift+M or Cmd+Shift+M)
# 4. Select a mobile device (e.g., iPhone 12 Pro)
# 5. Refresh the page
```

### 2. Test Different Breakpoints
- **Mobile**: Set width to 375px (iPhone) or 412px (Android)
- **Tablet**: Set width to 768px (iPad)
- **Desktop**: Set width to 1024px+

### 3. Test Swipe Gestures in DevTools
- Enable touch simulation in DevTools
- Click and drag left/right on the card list
- Should see metric switching

## Common Customizations

### Change Mobile Breakpoint
```typescript
// In src/hooks/useIsMobile.ts
export function useIsMobile(breakpoint: number = 768): boolean {
  // Change 768 to your desired breakpoint
  // e.g., 1024 for tablet-sized devices
}
```

### Add a New Metric
```typescript
// In src/components/mobile/MobileLayout.tsx
const METRICS = [
  { field: "TX_CONDITION_SCORE", label: "Condition Score" },
  { field: "TX_DISTRESS_SCORE", label: "Distress Score" },
  { field: "TX_RIDE_SCORE", label: "Ride Score" },
  { field: "TX_AADT_CURRENT", label: "AADT" },
  { field: "TX_MAINTENANCE_COST_AMT", label: "Maintenance Cost" },
  // Add your new metric here:
  { field: "YOUR_NEW_FIELD", label: "Your Label" },
]
```

### Change Swipe Sensitivity
```typescript
// In src/components/mobile/MobileLayout.tsx
const minSwipeDistance = 50 // Change this value (in pixels)
// Lower = more sensitive
// Higher = less sensitive
```

### Customize Card Height
```typescript
// In src/components/mobile/Card.tsx
<div
  className="w-full h-24 bg-gray-50 rounded border border-gray-200"
  //           ↑ Change h-24 to h-32 for taller cards
  onClick={onChartClick}
>
```

### Change Cards Per Page
```typescript
// In src/components/mobile/MobileLayout.tsx
// Currently shows all cards (infinite scroll)
// To add pagination, modify the processedData.map() loop:

const itemsPerPage = 20
const [currentPage, setCurrentPage] = useState(0)
const startIndex = currentPage * itemsPerPage
const endIndex = startIndex + itemsPerPage
const visibleData = processedData.slice(startIndex, endIndex)

// Then map over visibleData instead of processedData
```

## Troubleshooting

### Problem: Mobile layout not showing on mobile device
**Solution:**
1. Check if `useIsMobile()` is returning correct value
2. Add debug logging:
```typescript
const isMobile = useIsMobile()
console.log('Is Mobile:', isMobile, 'Width:', window.innerWidth)
```

### Problem: Swipe gestures not working
**Solution:**
1. Make sure you're testing on an actual touch device or with touch emulation
2. Check if another element is preventing touch events
3. Verify `onTouchStart`, `onTouchMove`, `onTouchEnd` are attached to correct element

### Problem: Cards not showing data
**Solution:**
1. Check if data is being loaded:
```typescript
console.log('Processed Data:', processedData)
console.log('Segment Data:', segmentDataByHighwayCounty)
```
2. Verify CSV files are accessible
3. Check browser console for errors

### Problem: Charts not opening when tapping card
**Solution:**
1. Verify `handleMobileChartClick` is being called
2. Check if `activeHeatMapData` state is updating
3. Ensure `ChartsView` component is imported correctly

### Problem: Map modal not working
**Solution:**
1. Check if highway is in `availableHighways` set
2. Verify `mapModalInfo` is being set correctly
3. Ensure GeoJSON data is loading properly

## Performance Tips

### 1. Limit Number of Cards Rendered
If you have many rows (1000+), consider virtual scrolling:
```bash
npm install react-window
# or
pnpm add react-window
```

Then use `FixedSizeList` from `react-window`:
```typescript
import { FixedSizeList } from 'react-window'

<FixedSizeList
  height={window.innerHeight - 100}
  itemCount={processedData.length}
  itemSize={180}
  width="100%"
>
  {({ index, style }) => (
    <div style={style}>
      <Card {...processedData[index]} />
    </div>
  )}
</FixedSizeList>
```

### 2. Optimize Chart Rendering
Add `React.memo` to heavy components:
```typescript
const Card = React.memo<CardProps>(({ ... }) => {
  // Component code
})

Card.displayName = 'Card'
```

### 3. Debounce Swipe Handler
```typescript
import { debounce } from 'lodash'

const debouncedSwipe = debounce((direction: 'left' | 'right') => {
  if (direction === 'left') setCurrentMetricIndex(...)
  else setCurrentMetricIndex(...)
}, 200)
```

## Extending Functionality

### Add Search to Mobile Layout
```typescript
// In MobileLayout.tsx, add:
const [searchTerm, setSearchTerm] = useState('')

const filteredData = useMemo(() => {
  if (!searchTerm) return processedData
  return processedData.filter(item =>
    item.highway.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.formattedCounty.toLowerCase().includes(searchTerm.toLowerCase())
  )
}, [processedData, searchTerm])

// Add search input in header:
<input
  type="text"
  value={searchTerm}
  onChange={(e) => setSearchTerm(e.target.value)}
  placeholder="Search highway or county..."
  className="w-full px-3 py-2 border rounded"
/>
```

### Add Filter Dropdown
```typescript
const [filterType, setFilterType] = useState<'all' | 'good' | 'poor'>('all')

const filteredData = useMemo(() => {
  if (filterType === 'all') return processedData
  
  return processedData.filter(item => {
    const score = item.scores[currentMetric.field]
    if (filterType === 'good') return score.category.includes('Good')
    if (filterType === 'poor') return score.category.includes('Poor')
    return true
  })
}, [processedData, filterType, currentMetric])
```

### Add Sort Options
```typescript
const [sortBy, setSortBy] = useState<'highway' | 'score'>('highway')

const sortedData = useMemo(() => {
  return [...processedData].sort((a, b) => {
    if (sortBy === 'highway') {
      return a.highway.localeCompare(b.highway)
    } else {
      const aScore = a.scores[currentMetric.field]?.value || 0
      const bScore = b.scores[currentMetric.field]?.value || 0
      return bScore - aScore // Descending order
    }
  })
}, [processedData, sortBy, currentMetric])
```

### Add Pull-to-Refresh
```bash
npm install react-pull-to-refresh
# or
pnpm add react-pull-to-refresh
```

```typescript
import PullToRefresh from 'react-pull-to-refresh'

<PullToRefresh onRefresh={handleRefresh}>
  <div className="cards-list">
    {/* Cards */}
  </div>
</PullToRefresh>
```

## Integration with Backend

### Add API Endpoint Support
```typescript
// In page.tsx, replace CSV loading with API call:
useEffect(() => {
  const fetchData = async () => {
    try {
      const response = await fetch('/api/highway-data')
      const data = await response.json()
      setPmisFeatures(data)
    } catch (error) {
      console.error('Failed to load data:', error)
    }
  }
  fetchData()
}, [])
```

### Add Real-time Updates
```typescript
import { useEffect } from 'react'

useEffect(() => {
  const eventSource = new EventSource('/api/highway-updates')
  
  eventSource.onmessage = (event) => {
    const newData = JSON.parse(event.data)
    setPmisFeatures(prev => [...prev, newData])
  }
  
  return () => eventSource.close()
}, [])
```

## Keyboard Shortcuts (Future Enhancement)

```typescript
useEffect(() => {
  const handleKeyPress = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') {
      handlePrevMetric()
    } else if (e.key === 'ArrowRight') {
      handleNextMetric()
    } else if (e.key === 'Escape') {
      // Close charts view if open
    }
  }
  
  window.addEventListener('keydown', handleKeyPress)
  return () => window.removeEventListener('keydown', handleKeyPress)
}, [])
```

## Analytics Integration

```typescript
// Track metric changes
const handleMetricChange = (newIndex: number) => {
  setCurrentMetricIndex(newIndex)
  
  // Send to analytics
  if (typeof window !== 'undefined' && window.gtag) {
    window.gtag('event', 'metric_change', {
      metric: METRICS[newIndex].label,
      method: 'swipe'
    })
  }
}

// Track chart opens
const handleCardChartClick = (highway: string, county: string) => {
  // ... existing code
  
  if (typeof window !== 'undefined' && window.gtag) {
    window.gtag('event', 'chart_open', {
      highway,
      county,
      metric: currentMetric.label
    })
  }
}
```

## Useful Commands

```bash
# Check TypeScript errors
npx tsc --noEmit

# Format code
npx prettier --write "src/**/*.{ts,tsx}"

# Lint code
npx eslint "src/**/*.{ts,tsx}"

# Run tests (if you have them)
npm test

# Build for production
npm run build

# Analyze bundle size
npm run build -- --analyze
```

## Component Props Reference

### MobileLayout
```typescript
interface MobileLayoutProps {
  processedData: ProcessedFeature[]
  segmentDataByHighwayCounty: Map<string, PMISFeature[]>
  isHighwayAvailable: (highway: string) => boolean
  handleMapClick: (highway: string, county: string) => void
  handleChartClick: (highway: string, county: string, field: string) => void
  activeHeatMapData: HeatMapData[]
  scoreGauges: ScoreGauges
  features: PMISFeature[]
  allAADTValues: number[]
  allCostValues: number[]
  onCloseAllCharts: () => void
  onRemoveChart: (id: string) => void
  onRemoveScore: (id: string, scoreValue: string) => void
  viewType: 'county' | 'district'
}
```

### Card
```typescript
interface CardProps {
  highway: string
  location: string
  currentMetric: string
  metricLabel: string
  segmentData: PMISFeature[]
  onMapClick: () => void
  onChartClick: () => void
  isMapAvailable: boolean
}
```

### ChartsView
```typescript
interface ChartsViewProps {
  activeHeatMapData: HeatMapData[]
  scoreGauges: ScoreGauges
  features: PMISFeature[]
  allAADTValues: number[]
  allCostValues: number[]
  onClose: () => void
  onCloseAll: () => void
  onRemoveChart: (id: string) => void
  onRemoveScore: (id: string, scoreValue: string) => void
}
```
