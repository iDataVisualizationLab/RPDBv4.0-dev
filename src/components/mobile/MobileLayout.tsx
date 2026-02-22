"use client"

import React, { useState, useMemo, useCallback, useEffect, useRef } from "react"
import { ITEMS_PER_PAGE } from "@/constants/pagination"
import Card, { PMISFeature } from "./Card"
import ChartsView from "./ChartsView"
import { FaChevronLeft, FaChevronRight, FaSearch, FaSort, FaChartBar } from "react-icons/fa"

interface MobileLayoutProps {
  processedData: Array<{
    highway: string
    county: string
    formattedCounty: string
    scores: {
      [key: string]: {
        value: number
        category: string
        color: string
      }
    }
  }>
  segmentDataByHighwayCounty: Map<string, PMISFeature[]>
  isHighwayAvailable: (highway: string) => boolean
  handleMapClick: (highway: string, county: string) => void
  handleChartClick: (highway: string, county: string, field: string) => void
  activeHeatMapData: {
    highway: string
    county: string
    scores: { value: string; label: string }[]
    id: string
  }[]
  scoreGauges: {
    [k in "condition" | "distress" | "ride" | "aadt" | "cost"]?: number
  }
  features: PMISFeature[]
  allAADTValues: number[]
  allCostValues: number[]
  onCloseAllCharts: () => void
  onRemoveChart: (id: string) => void
  onRemoveScore: (id: string, scoreValue: string) => void
  viewType: "county" | "district"
  setViewType: (viewType: "county" | "district") => void
}

const METRICS = [
  { field: "TX_CONDITION_SCORE", label: "Condition Score", sortKey: "condition" },
  { field: "TX_DISTRESS_SCORE", label: "Distress Score", sortKey: "distress" },
  { field: "TX_RIDE_SCORE", label: "Ride Score", sortKey: "ride" },
  { field: "TX_AADT_CURRENT", label: "AADT", sortKey: "aadt" },
  { field: "TX_MAINTENANCE_COST_AMT", label: "Maintenance Cost", sortKey: "cost" },
]

type SortOption = "none" | "highway" | "county" | "condition" | "distress" | "ride" | "aadt" | "cost"
type SortDirection = "asc" | "desc"

const MobileLayout: React.FC<MobileLayoutProps> = ({
  processedData,
  segmentDataByHighwayCounty,
  isHighwayAvailable,
  handleMapClick,
  handleChartClick,
  activeHeatMapData,
  scoreGauges,
  features,
  allAADTValues,
  allCostValues,
  onCloseAllCharts,
  onRemoveChart,
  onRemoveScore,
  viewType,
  setViewType,
}) => {
  const [currentMetricIndex, setCurrentMetricIndex] = useState(0)
  const [showChartsView, setShowChartsView] = useState(false)
  const [touchStart, setTouchStart] = useState<number | null>(null)
  const [touchEnd, setTouchEnd] = useState<number | null>(null)
  const [searchTerm, setSearchTerm] = useState("")
  const [sortBy, setSortBy] = useState<SortOption>("none")
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc")
  const scrollPositionRef = useRef(0)
  const containerRef = useRef<HTMLDivElement>(null)
  // Pagination state (global fixed page size)
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = ITEMS_PER_PAGE

  const currentMetric = METRICS[currentMetricIndex]

  // Global page-level loading is handled by the page; no local initial-load spinner here.

  // Handle swipe gestures
  const minSwipeDistance = 50

  const onTouchStart = (e: React.TouchEvent) => {
    setTouchEnd(null)
    setTouchStart(e.targetTouches[0].clientX)
  }

  const onTouchMove = (e: React.TouchEvent) => {
    setTouchEnd(e.targetTouches[0].clientX)
  }

  const onTouchEnd = () => {
    if (!touchStart || !touchEnd) return

    const distance = touchStart - touchEnd
    const isLeftSwipe = distance > minSwipeDistance
    const isRightSwipe = distance < -minSwipeDistance

    if (isLeftSwipe) {
      // Swipe left - next metric
      setCurrentMetricIndex((prev) => (prev + 1) % METRICS.length)
    }
    if (isRightSwipe) {
      // Swipe right - previous metric
      setCurrentMetricIndex((prev) => (prev - 1 + METRICS.length) % METRICS.length)
    }
  }

  const handlePrevMetric = () => {
    setCurrentMetricIndex((prev) => (prev - 1 + METRICS.length) % METRICS.length)
  }

  const handleNextMetric = () => {
    setCurrentMetricIndex((prev) => (prev + 1) % METRICS.length)
  }

  const handleOpenChartsView = useCallback(() => {
    if (containerRef.current) {
      scrollPositionRef.current = containerRef.current.scrollTop
    }
    setShowChartsView(true)
  }, [])

  const handleCardChartClick = useCallback(
    (highway: string, county: string) => {
      // Save scroll position before opening charts
      if (containerRef.current) {
        scrollPositionRef.current = containerRef.current.scrollTop
      }
      handleChartClick(highway, county, currentMetric.field)
      setShowChartsView(true)
    },
    [handleChartClick, currentMetric.field]
  )

  // Auto-show charts view when charts are added
  useEffect(() => {
    if (activeHeatMapData.length > 0) {
      setShowChartsView(true)
    }
  }, [activeHeatMapData.length])

  // Restore scroll position when returning from charts view
  useEffect(() => {
    if (!showChartsView && containerRef.current) {
      setTimeout(() => {
        if (containerRef.current) {
          containerRef.current.scrollTop = scrollPositionRef.current
        }
      }, 0)
    }
  }, [showChartsView])

  // Filter data based on search term
  const filteredData = useMemo(() => {
    if (!searchTerm) return processedData

    const lowercased = searchTerm.toLowerCase()
    return processedData.filter((item) => {
      const searchText = `${item.highway.toLowerCase()} ${item.formattedCounty.toLowerCase()}`
      return searchText.includes(lowercased)
    })
  }, [processedData, searchTerm])

  // Sort data based on sortBy and sortDirection (matches desktop TableModalPMIS exactly)
  const sortedData = useMemo(() => {
    if (sortBy === "none") {
      // Custom ranking mechanism (same as desktop)
      let dataToSort = [...filteredData]

      // Step 1: Sort by numYears desc
      dataToSort.sort((a, b) => ((b as any).numYears || 0) - ((a as any).numYears || 0))

      // Divide into buckets of 1400
      const bucketsL1: typeof filteredData[] = []
      for (let i = 0; i < dataToSort.length; i += 1400) {
        bucketsL1.push(dataToSort.slice(i, i + 1400))
      }

      // Step 2: For each L1 bucket, sort by refLength desc, then divide into 900
      const bucketsL2: typeof filteredData[] = []
      for (const bucket of bucketsL1) {
        bucket.sort((a, b) => ((b as any).refLength || 0) - ((a as any).refLength || 0))
        for (let i = 0; i < bucket.length; i += 900) {
          bucketsL2.push(bucket.slice(i, i + 900))
        }
      }

      // Step 3: For each L2 bucket, sort by dataAvail desc, then divide into 40
      const bucketsL3: typeof filteredData[] = []
      for (const bucket of bucketsL2) {
        bucket.sort((a, b) => ((b as any).dataAvail || 0) - ((a as any).dataAvail || 0))
        for (let i = 0; i < bucket.length; i += 40) {
          bucketsL3.push(bucket.slice(i, i + 40))
        }
      }

      // Step 4: For each L3 bucket, sort by interestingness desc
      const finalSorted: typeof filteredData = []
      for (const bucket of bucketsL3) {
        bucket.sort((a, b) => ((b as any).interestingness || 0) - ((a as any).interestingness || 0))
        finalSorted.push(...bucket)
      }

      return finalSorted
    }

    // User-selected sort
    return [...filteredData].sort((a, b) => {
      let comparison = 0

      if (sortBy === "highway") {
        comparison = a.highway.localeCompare(b.highway)
      } else if (sortBy === "county") {
        comparison = a.formattedCounty.localeCompare(b.formattedCounty)
      } else {
        // Sort by score field
        let fieldName = ""
        switch (sortBy) {
          case "condition": fieldName = "TX_CONDITION_SCORE"; break
          case "distress": fieldName = "TX_DISTRESS_SCORE"; break
          case "ride": fieldName = "TX_RIDE_SCORE"; break
          case "aadt": fieldName = "TX_AADT_CURRENT"; break
          case "cost": fieldName = "TX_MAINTENANCE_COST_AMT"; break
        }

        const aScore = a.scores[fieldName]
        const bScore = b.scores[fieldName]
        const aCategory = aScore?.category
        const bCategory = bScore?.category
        
        const aValue = (aCategory === "No Data" || aCategory === "Invalid" || aScore?.value == null)
          ? (sortDirection === "asc" ? Infinity : -Infinity)
          : aScore.value
        const bValue = (bCategory === "No Data" || bCategory === "Invalid" || bScore?.value == null)
          ? (sortDirection === "asc" ? Infinity : -Infinity)
          : bScore.value

        comparison = (aValue as number) - (bValue as number)
        
        // Secondary sort by county if scores are equal (matches desktop)
        if (comparison === 0) {
          comparison = a.formattedCounty.localeCompare(b.formattedCounty)
        }
      }

      return sortDirection === "asc" ? comparison : -comparison
    })
  }, [filteredData, sortBy, sortDirection])

  // Pagination derived data
  const totalPages = useMemo(() => Math.max(1, Math.ceil(sortedData.length / itemsPerPage)), [sortedData.length, itemsPerPage])
  const visibleCards = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage
    const endIndex = startIndex + itemsPerPage
    return sortedData.slice(startIndex, endIndex)
  }, [sortedData, currentPage, itemsPerPage])

  // Reset to page 1 when search, sort, or metric changes
  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, sortBy, sortDirection, currentMetricIndex])

  // Clamp currentPage if totalPages shrinks
  useEffect(() => {
    setCurrentPage((prev) => Math.min(prev, totalPages))
  }, [totalPages])

  // Scroll to top on page change
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = 0
    }
  }, [currentPage])

  // Toggle sort
  const handleSortToggle = () => {
    const sortOptions: SortOption[] = ["none", "highway", "county", "condition", "distress", "ride", "aadt", "cost"]
    const currentIndex = sortOptions.indexOf(sortBy)
    const nextIndex = (currentIndex + 1) % sortOptions.length
    setSortBy(sortOptions[nextIndex])
    // Reset to ascending when changing sort field
    if (nextIndex !== currentIndex) {
      setSortDirection("asc")
    }
  }

  // Toggle direction
  const handleDirectionToggle = () => {
    setSortDirection(prev => prev === "asc" ? "desc" : "asc")
  }

  // Check if a card's current metric is active
  const isCardActive = useCallback(
    (highway: string, county: string) => {
      return activeHeatMapData.some(
        (d) =>
          d.highway === highway &&
          d.county === county &&
          d.scores.some((s) => s.value === currentMetric.field)
      )
    },
    [activeHeatMapData, currentMetric.field]
  )

  // If charts view is open, render it
  if (showChartsView && activeHeatMapData.length > 0) {
    return (
      <ChartsView
        activeHeatMapData={activeHeatMapData}
        scoreGauges={scoreGauges}
        features={features}
        allAADTValues={allAADTValues}
        allCostValues={allCostValues}
        onClose={() => setShowChartsView(false)}
        onCloseAll={() => {
          onCloseAllCharts()
          setShowChartsView(false)
        }}
        onRemoveChart={(id) => {
          onRemoveChart(id)
          if (activeHeatMapData.length <= 1) {
            setShowChartsView(false)
          }
        }}
        onRemoveScore={onRemoveScore}
      />
    )
  }

  return (
    <div className="flex flex-col h-full bg-gray-50">
      {/* Metric Selector Header */}
      <div className="flex-shrink-0 bg-white shadow-md border-b border-gray-200">
        <div className="px-4 py-3 flex items-center justify-between">
          <button
            onClick={handlePrevMetric}
            className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
            aria-label="Previous metric"
          >
            <FaChevronLeft size={20} />
          </button>

          <div className="flex-1 text-center">
            <h2 className="text-lg font-bold text-gray-800">
              {currentMetric.label}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {activeHeatMapData.length > 0 && !showChartsView && (
              <button
                onClick={handleOpenChartsView}
                className="px-2 py-1 text-xs bg-blue-50 text-blue-700 border border-blue-200 rounded-md hover:bg-blue-100 transition-colors"
                aria-label="Back to charts"
              >
                <span className="inline-flex items-center gap-1">
                  <FaChartBar size={14} /> Charts
                </span>
              </button>
            )}
            <button
              onClick={handleNextMetric}
              className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              aria-label="Next metric"
            >
              <FaChevronRight size={20} />
            </button>
          </div>
        </div>

        {/* View Type Dropdown */}
        <div className="px-4 py-2 border-b bg-gray-50 flex-shrink-0">
          <div className="flex items-center gap-2">
            <label htmlFor="viewType" className="text-sm font-medium text-gray-700">
              View by:
            </label>
            <select
              id="viewType"
              value={viewType}
              onChange={(e) => {
                const newViewType = e.target.value as 'county' | 'district'
                setViewType(newViewType)
                // Reset search when switching views
                setSearchTerm("")
                setCurrentPage(1)
              }}
              className="px-3 py-1 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="county">County</option>
              <option value="district">District</option>
            </select>
          </div>
        </div>

        {/* Search Bar */}
        <div className="px-4 pb-3 pt-3">
          <div className="relative">
            <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={`Search highway or ${viewType === 'district' ? 'district' : 'county'}...`}
              className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                aria-label="Clear search"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Sort Controls */}
        <div className="px-4 pb-3 flex items-center gap-2">
          <button
            onClick={handleSortToggle}
            className="flex items-center gap-2 px-3 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors flex-1"
          >
            <FaSort size={14} />
            <span className="truncate">
              {sortBy === "none" ? "Default Order" : `Sort: ${sortBy === "county" ? (viewType === "district" ? "District" : "County") : sortBy.charAt(0).toUpperCase() + sortBy.slice(1)}`}
            </span>
          </button>
          {sortBy !== "none" && (
            <button
              onClick={handleDirectionToggle}
              className="px-3 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              aria-label="Toggle sort direction"
            >
              {sortDirection === "asc" ? "↑" : "↓"}
            </button>
          )}
        </div>

        {/* Results count */}
        {searchTerm && (
          <div className="px-4 pb-2 text-xs text-gray-500">
            {sortedData.length} result{sortedData.length !== 1 ? "s" : ""} found
          </div>
        )}
      </div>

      {/* Cards List */}
      <div
        ref={containerRef}
        className="flex-1 overflow-y-auto px-4 py-4"
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      >
        {sortedData.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <p className="text-gray-500 text-center">
              {searchTerm ? "No results found" : "No data available"}
            </p>
          </div>
        ) : (
          visibleCards.map((item, index) => {
            const key = `${item.highway}|${item.formattedCounty}`
            const segmentData = segmentDataByHighwayCounty.get(key) || []
            const isActive = isCardActive(item.highway, item.county)

            return (
              <Card
                key={`${item.highway}-${item.county}-${index}`}
                highway={item.highway}
                location={item.formattedCounty}
                currentMetric={currentMetric.field}
                metricLabel={currentMetric.label}
                segmentData={segmentData}
                onMapClick={() => handleMapClick(item.highway, item.county)}
                onChartClick={() => handleCardChartClick(item.highway, item.county)}
                isMapAvailable={isHighwayAvailable(item.highway)}
                isActive={isActive}
                index={index}
              />
            )
          })
        )}
      </div>

      {/* Pagination footer (matches table style) */}
      {totalPages > 1 && (
        <div className="border-t bg-gray-50 py-3 px-4 flex-shrink-0">
          <div className="flex items-center justify-between">
            <div className="text-sm text-gray-700">
              {sortedData.length > 0 && (
                <>
                  Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, sortedData.length)} of {sortedData.length} results
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                className="px-3 py-1 text-sm border rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Previous
              </button>
              <span className="text-sm text-gray-700">
                Page {currentPage} of {totalPages}
              </span>
              <button
                onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage === totalPages}
                className="px-3 py-1 text-sm border rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default MobileLayout
