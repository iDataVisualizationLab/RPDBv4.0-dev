"use client"

import React, { useState, useEffect } from "react"
import { FaMapMarkerAlt, FaSpinner, FaChevronDown, FaChevronUp } from "react-icons/fa"
import MiniSegmentChart from "@/components/chart/MiniSegmentChart"
import dynamic from "next/dynamic"
import { getScoreCategory, getCategoryColor } from "@/app/(app)/general/pmis/highway-heatmaps/TableModalPMIS"

const HighwaySegmentChart = dynamic(() => import("@/components/chart/HighwaySegmentChart"), { ssr: false })

export interface PMISFeature {
  properties: {
    TX_SIGNED_HIGHWAY_RDBD_ID?: string
    COUNTY?: string
    RESPONSIBLE_DISTRICT?: string
    EFF_YEAR?: string | number
    TX_BEG_REF_MARKER_NBR?: string | number
    TX_BEG_REF_MRKR_DISP?: string | number
    TX_END_REF_MARKER_NBR?: string | number
    TX_END_REF_MARKER_DISP?: string | number
    TX_CONDITION_SCORE?: number | string
    TX_DISTRESS_SCORE?: number | string
    TX_RIDE_SCORE?: number | string
    TX_AADT_CURRENT?: number | string
    TX_MAINTENANCE_COST_AMT?: number | string
    TX_LENGTH?: number | string
    IS_GAP_BRIDGE?: boolean
    GAP_SIZE_MILES?: number
    BRIDGE_POS_ABS?: number
    [key: string]: any
  }
  geometry?: any
}

interface CardProps {
  highway: string
  location: string
  currentMetric: string
  metricLabel: string
  segmentData: PMISFeature[]
  onMapClick: () => void
  onChartClick: () => void
  isMapAvailable: boolean
  isActive?: boolean
  index?: number
}

const Card: React.FC<CardProps> = ({
  highway,
  location,
  currentMetric,
  metricLabel,
  segmentData,
  onMapClick,
  onChartClick,
  isMapAvailable,
  isActive = false,
  index = 0,
}) => {
  // Deferred loading for thumbnails (non-blocking)
  const [isChartReady, setIsChartReady] = useState(false)
  const [isExpanded, setIsExpanded] = useState(false)

  useEffect(() => {
    // Stagger rendering to prevent blocking the main thread
    // Each chart renders slightly after the previous one
    const handle = setTimeout(() => setIsChartReady(true), index * 2)
    return () => clearTimeout(handle)
  }, [index])

  const handleCardClick = () => {
    if (hasValidData) {
      setIsExpanded(!isExpanded)
      // Still call the original handler for any additional logic
      if (!isExpanded) {
        onChartClick()
      }
    }
  }

  // Check if there's any valid data for the current metric
  const hasValidData = React.useMemo(() => {
    if (!segmentData || segmentData.length === 0) return false
    
    // Check if there's at least one segment with a valid score for the current metric
    return segmentData.some((segment) => {
      if (segment.properties?.IS_GAP_BRIDGE) return false
      const score = Number(segment.properties?.[currentMetric])
      return isFinite(score) && score > 0
    })
  }, [segmentData, currentMetric])

  // Get the color for the loading spinner (matches desktop table behavior)
  const spinnerColor = React.useMemo(() => {
    if (!segmentData || segmentData.length === 0) return "#9ca3af" // gray-400

    // Find first valid segment to get score and color
    const validSegment = segmentData.find((segment) => {
      if (segment.properties?.IS_GAP_BRIDGE) return false
      const score = Number(segment.properties?.[currentMetric])
      return isFinite(score) && score > 0
    })

    if (!validSegment) return "#9ca3af"

    const score = Number(validSegment.properties[currentMetric])
    let scoreType = ""
    switch (currentMetric) {
      case "TX_CONDITION_SCORE": scoreType = "condition"; break
      case "TX_DISTRESS_SCORE": scoreType = "distress"; break
      case "TX_RIDE_SCORE": scoreType = "ride"; break
      case "TX_AADT_CURRENT": scoreType = "aadt"; break
      case "TX_MAINTENANCE_COST_AMT": scoreType = "cost"; break
      default: return "#9ca3af"
    }

    const category = getScoreCategory(scoreType, score)
    return getCategoryColor(category, scoreType)
  }, [segmentData, currentMetric])

  return (
    <div className={`bg-white rounded-lg shadow-sm border border-gray-200 mb-2 transition-all ${
      isExpanded ? "shadow-md" : ""
    }`}>
      {/* Card Header - Always visible */}
      <div className="p-3">
        <div className="flex items-center gap-3">
          {/* Left side: Highway info and map button */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="text-base font-bold text-gray-800">{highway}</h3>
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  onMapClick()
                }}
                disabled={!isMapAvailable}
                className={`rounded-full transition border inline-flex items-center justify-center flex-shrink-0 ${
                  isMapAvailable
                    ? "bg-blue-100 hover:bg-blue-200 border-transparent p-1"
                    : "bg-gray-100 cursor-not-allowed opacity-50 border-gray-200"
                }`}
                title={isMapAvailable ? "View on map" : "Highway not available on map"}
              >
                <FaMapMarkerAlt className={isMapAvailable ? "text-blue-600" : "text-gray-400"} size={8} />
              </button>
            </div>
            <p className="text-xs text-gray-600 truncate">{location}</p>
          </div>

          {/* Right side: Small Chart Thumbnail */}
          <div
            className={`w-32 h-16 bg-gray-50 rounded cursor-pointer transition-colors relative flex-shrink-0 focus:outline-none ${
              isExpanded ? "border-2 border-blue-500" : "border border-gray-200 hover:border-blue-400"
            }`}
            onClick={handleCardClick}
            title={hasValidData ? (isExpanded ? "Collapse chart" : "Expand to view full chart") : "No data available"}
          >
            {!isChartReady ? (
              <div className="flex items-center justify-center h-full">
                <FaSpinner className="animate-spin" size={16} style={{ color: spinnerColor }} />
              </div>
            ) : hasValidData ? (
              <MiniSegmentChart
                data={segmentData}
                metric={currentMetric}
                getCategory={getScoreCategory}
                getCategoryColor={getCategoryColor}
              />
            ) : (
              <div className="flex items-center justify-center h-full text-gray-400 text-xs">
                No Data
              </div>
            )}
            {/* Expand/Collapse indicator */}
            {hasValidData && isChartReady && (
              <div className="absolute bottom-0 right-0 bg-blue-500 text-white rounded-tl rounded-br p-0.5">
                {isExpanded ? <FaChevronUp size={8} /> : <FaChevronDown size={8} />}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Expanded Chart View */}
      {isExpanded && hasValidData && (
        <div className="border-t border-gray-200 p-3 bg-gray-50">
          <div className="mb-2">
            <h4 className="text-sm font-semibold text-gray-700">{metricLabel}</h4>
          </div>
          <div className="bg-white rounded border border-gray-200 p-2 relative overflow-hidden" style={{ height: '420px' }}>
            <HighwaySegmentChart
              data={segmentData}
                selectedHighway={highway}
                selectedScore={{
                  value: currentMetric,
                  label: metricLabel
                }}
            />
          </div>
        </div>
      )}
    </div>
  )
}

export default Card
