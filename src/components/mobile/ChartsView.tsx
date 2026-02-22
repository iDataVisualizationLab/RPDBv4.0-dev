"use client"

import React, { useMemo } from "react"
import { FaChevronLeft } from "react-icons/fa"
import dynamic from "next/dynamic"

const HeatMapModal = dynamic(() => import("@/app/(app)/general/pmis/highway-heatmaps/HeatMapModal"), { ssr: false })
const ScoreGauge = dynamic(() => import("@/components/chart/ScoreGauge"), { ssr: false })
const CategoryBarChart = dynamic(() => import("@/components/chart/CategoryBarChart"), { ssr: false })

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

interface ChartsViewProps {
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
  onClose: () => void
  onCloseAll: () => void
  onRemoveChart: (id: string) => void
  onRemoveScore: (id: string, scoreValue: string) => void
}

const fieldToScoreType: Record<string, string> = {
  TX_CONDITION_SCORE: "condition",
  TX_DISTRESS_SCORE: "distress",
  TX_RIDE_SCORE: "ride",
  TX_AADT_CURRENT: "aadt",
  TX_MAINTENANCE_COST_AMT: "cost",
}

const ChartsView: React.FC<ChartsViewProps> = ({
  activeHeatMapData,
  scoreGauges,
  features,
  allAADTValues,
  allCostValues,
  onClose,
  onCloseAll,
  onRemoveChart,
  onRemoveScore,
}) => {
  const renderVisualization = (type: string, value: number) => {
    const key = `${type}-${value}`
    if (type === "aadt") {
      return <CategoryBarChart key={key} value={value} dataType="aadt" allValues={allAADTValues} />
    }
    if (type === "cost") {
      return <CategoryBarChart key={key} value={value} dataType="cost" allValues={allCostValues} />
    }
    return <ScoreGauge key={key} value={value} scoreType={type as "condition" | "distress" | "ride"} />
  }

  return (
    <div className="fixed inset-0 bg-white z-50 flex flex-col">
      {/* Header */}
      <div className="flex-shrink-0 px-4 py-3 bg-gradient-to-r from-[rgb(20,55,90)] to-[rgb(30,65,100)] text-white flex justify-between items-center shadow-md">
        <div className="flex items-center gap-3">
          <button
            onClick={onClose}
            className="px-2 py-1 hover:bg-white/20 rounded transition-colors flex items-center gap-2"
            title="Back to cards"
          >
            <FaChevronLeft size={18} />
            <span className="text-sm">Back</span>
          </button>
          <span className="font-bold text-lg">PMIS Heat Maps</span>
        </div>
        <button
          onClick={onCloseAll}
          className="px-3 py-1 bg-white/20 hover:bg-white/30 rounded text-sm transition-colors"
          title="Close all charts"
        >
          Close All
        </button>
      </div>

      {/* Score Gauges */}
      {Object.keys(scoreGauges).length > 0 && (
        <div className="flex-shrink-0 p-3 bg-gray-50 overflow-x-auto border-b border-gray-200">
          <div className="flex gap-4">
            {Object.entries(scoreGauges).map(([type, value]) => (
              <div
                key={`viz-${type}`}
                className="w-[180px] h-[100px] flex-shrink-0"
              >
                {renderVisualization(type, value || 0)}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Charts List */}
      <div className="flex-1 overflow-y-auto p-4 bg-gray-50">
        {activeHeatMapData.map((data) => (
          <div key={data.id} className="mb-4">
            <HeatMapModal
              id={data.id}
              highway={data.highway}
              county={data.county}
              selectedScores={data.scores}
              features={features}
              onClose={() => onRemoveChart(data.id)}
              onRemoveScore={(scoreValue) => onRemoveScore(data.id, scoreValue)}
            />
          </div>
        ))}
      </div>
    </div>
  )
}

export default ChartsView
