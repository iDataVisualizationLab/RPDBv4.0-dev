"use client"

import React, { useEffect, useState, useCallback, useRef, useMemo } from "react"
import { useResizeDetector } from "react-resize-detector"
import { routePublic } from "@/config"
import TableModalPMIS from "../highway-heatmaps/TableModalPMIS"
import Papa from "papaparse"
import { useIsMobile } from "@/hooks/useIsMobile"
import dynamicImport from "next/dynamic"
import { FaExpand, FaCompress, FaTimes } from "react-icons/fa"

// Dynamically import HighwayScene3D to avoid SSR issues with ArcGIS
const HighwayScene3D = dynamicImport(
  () => import("@/components/map-arcgis/HighwayScene3D"),
  { ssr: false }
)

// Map field names to score types
const fieldToScoreType: Record<string, string> = {
  TX_CONDITION_SCORE: "condition",
  TX_DISTRESS_SCORE: "distress",
  TX_RIDE_SCORE: "ride",
  TX_AADT_CURRENT: "aadt",
  TX_MAINTENANCE_COST_AMT: "cost",
}

interface ChartData {
  highway: string
  county: string
  field: string
}

const HighwayHeatmaps3D: React.FC = () => {
  const isMobile = useIsMobile()

  // State
  const [selectedHighway, setSelectedHighway] = useState<string | null>(null)
  const [containerDimensions, setContainerDimensions] = useState({ width: 0, height: 0 })
  const [pmisFeatures, setPmisFeatures] = useState<any[]>([])
  const [activeHeatMapData, setActiveHeatMapData] = useState<
    { highway: string; county: string; scores: { value: string; label: string }[]; id: string }[]
  >([])

  // Table search state
  const [tableSearch, setTableSearch] = useState("")
  const [debouncedTableSearch, setDebouncedTableSearch] = useState("")

  // View type state
  const [viewType, setViewType] = useState<'county' | 'district'>('county')
  const [processedData, setProcessedData] = useState<any[]>([])
  const [segmentDataByHighwayCounty, setSegmentDataByHighwayCounty] = useState<Map<string, any[]>>(new Map())
  const [availableHighways, setAvailableHighways] = useState<Set<string>>(new Set())

  // Loading states
  const [isPmisLoaded, setIsPmisLoaded] = useState(false)
  const [isTableLoaded, setIsTableLoaded] = useState(false)
  const [isDecompressing, setIsDecompressing] = useState(true)

  // 3D Map filter state - when user clicks on table, we filter and zoom the 3D map
  const [filterHighway, setFilterHighway] = useState<string | null>(null)
  const [filterLocation, setFilterLocation] = useState<string | null>(null)

  // Ref to store zoomTo function from HighwayScene3D
  const zoomToRef = useRef<((highway: string, location: string, locationType: 'county' | 'district') => void) | null>(null)

  // Split panel state
  const [leftPanelWidth, setLeftPanelWidth] = useState(45) // Percentage
  const [isDragging, setIsDragging] = useState(false)
  const [isMapFullscreen, setIsMapFullscreen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const dragStartX = useRef(0)
  const dragStartWidth = useRef(45)

  // Heatmap ID counter
  const heatmapIdCounter = useRef(0)
  const getNextHeatmapId = () => {
    heatmapIdCounter.current += 1
    return `heatmap-${heatmapIdCounter.current}`
  }

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedTableSearch(tableSearch), 150)
    return () => clearTimeout(timer)
  }, [tableSearch])

  // Resize detector for table container
  const {
    ref: tableContainerRef,
    width,
    height,
  } = useResizeDetector({ refreshMode: "debounce", refreshRate: 100 })

  useEffect(() => {
    if (width && height) setContainerDimensions({ width, height })
  }, [width, height])

  // Load PMIS features
  useEffect(() => {
    setIsPmisLoaded(false)
    setIsDecompressing(true)
    Papa.parse(`${routePublic}/files/PMIS_merged.csv`, {
      download: true,
      header: true,
      dynamicTyping: true,
      skipEmptyLines: true,
      complete: (results) => {
        const features = results.data.map((row: any) => ({ properties: row }))
        setIsDecompressing(false)
        setPmisFeatures(features)
        setIsPmisLoaded(true)
      },
      error: (err: any) => {
        console.error("Failed to load PMIS data:", err)
        setIsDecompressing(false)
        setIsPmisLoaded(true)
      },
    })
  }, [])

  // Handle chart click - add to heatmap data and filter/zoom 3D map
  const handleAddChart = useCallback(
    (chart: ChartData, scoreValue: number) => {
      // Get score label
      let scoreLabel: string
      switch (chart.field) {
        case "TX_AADT_CURRENT": scoreLabel = "AADT"; break
        case "TX_MAINTENANCE_COST_AMT": scoreLabel = "Maintenance Cost"; break
        case "TX_CONDITION_SCORE": scoreLabel = "Condition Score"; break
        case "TX_DISTRESS_SCORE": scoreLabel = "Distress Score"; break
        case "TX_RIDE_SCORE": scoreLabel = "Ride Score"; break
        default:
          scoreLabel = chart.field.replace("TX_", "").split("_").map((w) => w.charAt(0) + w.slice(1).toLowerCase()).join(" ")
      }

      const newScore = { value: chart.field, label: scoreLabel }

      // Check if this highway/county combo already exists
      const existingIndex = activeHeatMapData.findIndex(
        (item) => item.highway === chart.highway && item.county === chart.county,
      )

      if (existingIndex >= 0) {
        setActiveHeatMapData((prev) => {
          const updated = [...prev]
          const scoreExists = updated[existingIndex].scores.some((s) => s.value === chart.field)
          if (!scoreExists) {
            updated[existingIndex] = { ...updated[existingIndex], scores: [...updated[existingIndex].scores, newScore] }
          }
          return updated
        })
      } else {
        setActiveHeatMapData((prev) => [
          ...prev,
          { highway: chart.highway, county: chart.county, scores: [newScore], id: getNextHeatmapId() },
        ])
      }

      // Filter and zoom the 3D map to this highway/location
      setFilterHighway(chart.highway)
      setFilterLocation(chart.county)

      // Call zoomTo if available
      if (zoomToRef.current) {
        zoomToRef.current(chart.highway, chart.county, viewType)
      }
    },
    [activeHeatMapData, viewType],
  )

  // Handle map click from table - zoom to highway/location on 3D map
  const showMapModal = useCallback((highway: string, location: string, locationType: 'county' | 'district') => {
    setFilterHighway(highway)
    setFilterLocation(location)

    // Call zoomTo if available
    if (zoomToRef.current) {
      zoomToRef.current(highway, location, locationType)
    }
  }, [])

  // Handle receiving zoomTo function from HighwayScene3D
  const handleZoomToReady = useCallback((zoomTo: (highway: string, location: string, locationType: 'county' | 'district') => void) => {
    zoomToRef.current = zoomTo
  }, [])

  // Clear filter
  const clearFilter = useCallback(() => {
    setFilterHighway(null)
    setFilterLocation(null)
  }, [])

  // Table data processed callback
  const handleTableDataProcessed = useCallback((data: any[]) => {
    setProcessedData(data)
    if (Array.isArray(data) && data.length > 0) setIsTableLoaded(true)
  }, [])

  // Draggable split panel handlers
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (!containerRef.current) return
    setIsDragging(true)
    dragStartX.current = e.clientX
    dragStartWidth.current = leftPanelWidth
    e.preventDefault()
  }, [leftPanelWidth])

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isDragging || !containerRef.current) return
    const containerRect = containerRef.current.getBoundingClientRect()
    const deltaX = e.clientX - dragStartX.current
    const deltaPercent = (deltaX / containerRect.width) * 100
    const newWidth = Math.min(Math.max(dragStartWidth.current + deltaPercent, 20), 80)
    setLeftPanelWidth(newWidth)
  }, [isDragging])

  const handleMouseUp = useCallback(() => setIsDragging(false), [])

  useEffect(() => {
    if (isDragging) {
      document.addEventListener("mousemove", handleMouseMove)
      document.addEventListener("mouseup", handleMouseUp)
      document.body.style.cursor = "col-resize"
      document.body.style.userSelect = "none"
      return () => {
        document.removeEventListener("mousemove", handleMouseMove)
        document.removeEventListener("mouseup", handleMouseUp)
        document.body.style.cursor = ""
        document.body.style.userSelect = ""
      }
    }
  }, [isDragging, handleMouseMove, handleMouseUp])

  // Table modal component (memoized)
  const tableModalComponent = useMemo(() => (
    <TableModalPMIS
      title="PMIS Highway Data"
      containerDimensions={containerDimensions}
      setSelectedHighway={setSelectedHighway}
      addChart={handleAddChart}
      activeHeatMapData={activeHeatMapData}
      showMapModal={showMapModal}
      mapModalOpen={false}
      mapModalInfo={filterHighway && filterLocation ? { highway: filterHighway, location: filterLocation, locationType: viewType } : null}
      search={debouncedTableSearch}
      setSearch={setTableSearch}
      features={pmisFeatures}
      viewType={viewType}
      setViewType={setViewType}
      onDataProcessed={handleTableDataProcessed}
      onSegmentDataReady={setSegmentDataByHighwayCounty}
      onAvailableHighwaysReady={setAvailableHighways}
    />
  ), [containerDimensions, handleAddChart, activeHeatMapData, showMapModal, filterHighway, filterLocation, debouncedTableSearch, pmisFeatures, viewType, handleTableDataProcessed])

  // Mobile fallback - just show table
  if (isMobile) {
    return (
      <div className="flex flex-col h-screen overflow-hidden">
        <div className="p-4 bg-gradient-to-r from-[rgb(20,55,90)] to-[rgb(30,65,100)] text-white">
          <h1 className="text-lg font-bold">3D Highway Heatmaps</h1>
          <p className="text-sm opacity-80">3D view is optimized for desktop. Showing table view.</p>
        </div>
        {tableModalComponent}
      </div>
    )
  }

  // Desktop layout with split screen
  return (
    <div className="flex flex-col h-screen overflow-hidden bg-gray-100">
      {/* Header */}
      <div className="flex-shrink-0 px-4 py-2 bg-gradient-to-r from-[rgb(20,55,90)] to-[rgb(30,65,100)] text-white flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold">3D Highway Condition Heatmaps</h1>
          <p className="text-xs opacity-80">Click on table rows to filter and zoom the 3D map</p>
        </div>
        {filterHighway && (
          <button
            onClick={clearFilter}
            className="flex items-center gap-2 px-3 py-1.5 bg-white/20 hover:bg-white/30 rounded text-sm transition-colors"
          >
            <FaTimes size={12} />
            Clear Filter
          </button>
        )}
      </div>

      {/* Split panel container */}
      <div
        ref={containerRef}
        className="flex-grow flex overflow-hidden relative"
      >
        {/* Left panel - Table */}
        {!isMapFullscreen && (
          <div
            ref={tableContainerRef}
            className="h-full overflow-hidden bg-white border-r border-gray-300"
            style={{ width: `${leftPanelWidth}%` }}
          >
            {/* Decompression overlay */}
            {isDecompressing && (
              <div className="absolute inset-0 z-50 flex items-center justify-center bg-white">
                <div className="flex flex-col items-center justify-center">
                  <div className="h-6 w-6 rounded-full border-2 border-gray-300 border-t-blue-500 animate-spin"></div>
                  <p className="mt-2 text-sm font-medium text-gray-700">Loading data...</p>
                </div>
              </div>
            )}
            {tableModalComponent}
          </div>
        )}

        {/* Drag handle */}
        {!isMapFullscreen && (
          <div
            className="w-1 bg-gray-300 hover:bg-blue-500 cursor-col-resize transition-colors flex-shrink-0 relative group"
            onMouseDown={handleMouseDown}
          >
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-12 bg-gray-400 group-hover:bg-blue-600 rounded-full opacity-50 group-hover:opacity-100 transition-all" />
          </div>
        )}

        {/* Right panel - 3D Map */}
        <div
          className="h-full overflow-hidden relative"
          style={{ width: isMapFullscreen ? '100%' : `${100 - leftPanelWidth}%` }}
        >
          {/* Fullscreen toggle */}
          <button
            onClick={() => setIsMapFullscreen(!isMapFullscreen)}
            className="absolute top-2 right-2 z-20 p-2 bg-white/90 hover:bg-white rounded shadow-md transition-colors"
            title={isMapFullscreen ? "Exit fullscreen" : "Fullscreen map"}
          >
            {isMapFullscreen ? <FaCompress size={14} /> : <FaExpand size={14} />}
          </button>

          <HighwayScene3D
            height="100%"
            filterHighway={filterHighway}
            filterLocation={filterLocation}
            filterLocationType={viewType}
            onZoomToReady={handleZoomToReady}
          />
        </div>
      </div>
    </div>
  )
}

export default HighwayHeatmaps3D
