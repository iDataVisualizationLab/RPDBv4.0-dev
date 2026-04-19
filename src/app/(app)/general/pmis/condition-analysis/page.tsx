"use client"

import type React from "react"
import { useEffect, useState, useMemo, useCallback, useRef } from "react"
import { routePublic } from "@/config"
import dynamic from "next/dynamic"
import { components } from "react-select"
import { useGlobalLoading } from "@/context/GlobalLoadingContext"
import { useIsMobile } from "@/hooks/useIsMobile"
import MapExplorerModal from "@/components/map-arcgis/MapExplorerModal"
import GeoJSONLayer from "@arcgis/core/layers/GeoJSONLayer"
import PopupTemplate from "@arcgis/core/PopupTemplate"
import type MapView from "@arcgis/core/views/MapView"
import {
  getAllHighwaysAndRoadbeds,
  getCountiesByHighwayAndRoadbed,
  getSegmentsWithRMAndDisplacement,
  SegmentWithRMAndDisplacement,
  getPmisYearlyScores,
  PmisYearlyScoresRow
} from "@/lib/api/database/pmis/pmis"
import { useSideNavContext } from "@/context/SideNavContext"
import { zoomToHighwayCounty as zoomToHwyCnty } from "@/lib/map/zoom";

// Dynamically import Plotly and react-select
const Plot = dynamic(() => import("react-plotly.js"), { ssr: false })
const Select = dynamic(() => import("react-select"), { ssr: false })

// Component with immediate feedback
const Option = (props: any) => {
  const handleSelect = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    props.selectOption(props.data)
  }

  return (
    <components.Option {...props}>
      <div className="flex items-center gap-2 px-2 py-1">
        <div className="relative inline-block">
          <input
            type="checkbox"
            checked={props.isSelected}
            onChange={() => null}
            onClick={handleSelect}
            className={`w-4 h-4 border border-gray-300 rounded cursor-pointer
              ${props.isSelected ? "bg-blue-600 border-blue-600" : "bg-white"}
              hover:border-blue-500 focus:outline-none focus:ring-2 
              focus:ring-blue-500 focus:ring-offset-0 appearance-none`}
          />
          <svg
            className={`absolute top-0 left-0 w-4 h-4 pointer-events-none text-white
              ${props.isSelected ? "block" : "hidden"}`}
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M4 8l2 2 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <span className="text-sm text-gray-700 select-none cursor-pointer">{props.label}</span>
      </div>
    </components.Option>
  )
}

const MenuList = ({ children, ...props }: any) => {
  const allSelected = props.getValue().length === props.options.length

  const toggleAll = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (allSelected) {
      props.clearValue()
    } else {
      props.setValue(props.options)
    }
  }

  return (
    <components.MenuList {...props}>
      <div className="sticky top-0 bg-white border-b border-gray-200">
        <div className="flex items-center gap-2 px-2 py-1">
          <div className="relative inline-block">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={() => null}
              onClick={toggleAll}
              className={`w-4 h-4 border border-gray-300 rounded cursor-pointer
                ${allSelected ? "bg-blue-600 border-blue-600" : "bg-white"}
                hover:border-blue-500 focus:outline-none focus:ring-2 
                focus:ring-blue-500 focus:ring-offset-0 appearance-none`}
            />
            <svg
              className={`absolute top-0 left-0 w-4 h-4 pointer-events-none text-white
                ${allSelected ? "visible" : "invisible"}`}
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M4 8l2 2 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <span className="text-sm text-gray-700 select-none cursor-pointer" onClick={toggleAll}>
            Select All
          </span>
        </div>
      </div>
      {children}
    </components.MenuList>
  )
}

// Add this helper function
const formatSelectedValues = (selectedValues: Array<{ value: string | number; label: string }>, options: any[], maxDisplay = 3) => {
  if (selectedValues.length === 0) return ""

  const selectedLabels = selectedValues.map((item) => {
    return item.label || String(item.value)
  })

  return selectedValues.length > maxDisplay
    ? `${selectedLabels.slice(0, maxDisplay).join(", ")}... (${selectedValues.length})`
    : selectedLabels.join(", ")
}

// Add this helper function at the top of your component or in a utils file
const getScoreCategory = (scoreType: string, score: number): string => {
  if (scoreType === "condition" || scoreType === "distress") {
    if (score < 35) return "Very Poor"
    if (score < 50) return "Poor"
    if (score < 70) return "Fair"
    if (score < 90) return "Good"
    return "Very Good"
  } else {
    // ride score
    if (score < 1) return "Very Poor"
    if (score < 2) return "Poor"
    if (score < 3) return "Fair"
    if (score < 4) return "Good"
    return "Very Good"
  }
}

const getCategoryColor = (category: string): string => {
  switch (category) {
    case "Very Poor":
      return "rgb(239, 68, 68)"
    case "Poor":
      return "rgb(249, 115, 22)"
    case "Fair":
      return "rgb(234, 179, 8)"
    case "Good":
      return "rgb(34, 197, 94)"
    case "Very Good":
      return "rgb(21, 128, 61)"
    default:
      return "rgb(75, 85, 99)"
  }
}

// Tooltip component
const RatingCriteriaTooltip = ({ visible }: { visible: boolean }) => {
  if (!visible) return null

  return (
    <div className="absolute z-10 bg-white shadow-lg rounded-lg p-3 border border-gray-200 w-[460px]">
      <div className="text-sm font-medium mb-2">PMIS Pavement Condition Rating Criteria (TxDOT, 2023)</div>
      <table className="w-full text-xs border-collapse">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-2 py-1 border border-gray-200 text-left">Category</th>
            <th className="px-2 py-1 border border-gray-200 text-left">Condition Score</th>
            <th className="px-2 py-1 border border-gray-200 text-left">Distress Score</th>
            <th className="px-2 py-1 border border-gray-200 text-left">Ride Score</th>
          </tr>
        </thead>
        <tbody>
          <tr className="bg-green-50">
            <td className="px-2 py-1 border border-gray-200 font-medium">Very Good</td>
            <td className="px-2 py-1 border border-gray-200">90 to 100</td>
            <td className="px-2 py-1 border border-gray-200">90 to 100</td>
            <td className="px-2 py-1 border border-gray-200">4.0 to 5.0</td>
          </tr>
          <tr className="bg-green-100">
            <td className="px-2 py-1 border border-gray-200 font-medium">Good</td>
            <td className="px-2 py-1 border border-gray-200">70 to 89</td>
            <td className="px-2 py-1 border border-gray-200">80 to 89</td>
            <td className="px-2 py-1 border border-gray-200">3.0 to 3.9</td>
          </tr>
          <tr className="bg-yellow-50">
            <td className="px-2 py-1 border border-gray-200 font-medium">Fair</td>
            <td className="px-2 py-1 border border-gray-200">50 to 69</td>
            <td className="px-2 py-1 border border-gray-200">70 to 79</td>
            <td className="px-2 py-1 border border-gray-200">2.0 to 2.9</td>
          </tr>
          <tr className="bg-orange-50">
            <td className="px-2 py-1 border border-gray-200 font-medium">Poor</td>
            <td className="px-2 py-1 border border-gray-200">35 to 49</td>
            <td className="px-2 py-1 border border-gray-200">60 to 69</td>
            <td className="px-2 py-1 border border-gray-200">1.0 to 1.9</td>
          </tr>
          <tr className="bg-red-50">
            <td className="px-2 py-1 border border-gray-200 font-medium">Very Poor</td>
            <td className="px-2 py-1 border border-gray-200">1 to 34</td>
            <td className="px-2 py-1 border border-gray-200">1 to 59</td>
            <td className="px-2 py-1 border border-gray-200">0.1 to 0.9</td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}
const PMIS = () => {
  const { selectedResource } = useSideNavContext();
  const { setLoading } = useGlobalLoading()
  const [highwayOptions, setHighwayOptions] = useState<any[]>([])
  const [countyOptions, setCountyOptions] = useState<any[]>([])
  const [segmentRows, setSegmentRows] = useState<SegmentWithRMAndDisplacement[]>([])
  const [beginRMOptions, setBeginRMOptions] = useState<any[]>([])

  const [selectedHighway, setSelectedHighway] = useState<{ value: string, label: string, highwayId: number, roadbedId: number, highwayName: string, roadbedName: string } | null>(null)
  const [selectedCounty, setSelectedCounty] = useState<{ value: number, label: string } | null>(null)

  const [selectedBeginRM, setSelectedBeginRM] = useState<{ value: string, label: string }[]>([])
  const [selectedEndRM, setSelectedEndRM] = useState<{ value: string, label: string }[]>([])
  const [selectedBeginRMDisplace, setSelectedBeginRMDisplace] = useState<{ value: string, label: string }[]>([])
  const [selectedEndRMDisplace, setSelectedEndRMDisplace] = useState<{ value: string, label: string }[]>([])


  const [isLoading, setIsLoading] = useState(false)
  const [initialLoading, setInitialLoading] = useState(true)
  const [scores, setScores] = useState<PmisYearlyScoresRow[]>([])
  const isMobile = useIsMobile()

  const [showMapModal, setShowMapModal] = useState(false)
  const [showCRCP, setShowCRCP] = useState(true)
  const [showTooltip, setShowTooltip] = useState({
    condition: false,
    distress: false,
    ride: false,
  })
  const [isExporting, setIsExporting] = useState(false)

  useEffect(() => {
    getAllHighwaysAndRoadbeds(selectedResource).then(rows => {
      setHighwayOptions(
        rows.map(r => ({
          value: `${r.intHighwayId}|${r.intRoadbedId}`,
          label: `${r.strHighway}-${r.strRoadbed}`,
          highwayId: r.intHighwayId,
          highwayName: r.strHighway,
          roadbedId: r.intRoadbedId,
          roadbedName: r.strRoadbed,
        }))
      )
    })
  }, [selectedResource])
  useEffect(() => {
    if (!selectedHighway) {
      setCountyOptions([])
      return
    }

    const [highwayId, roadbedId] = [selectedHighway.highwayId, selectedHighway.roadbedId]

    getCountiesByHighwayAndRoadbed(highwayId, roadbedId, selectedResource).then(rows => {
      setCountyOptions(
        rows.map(c => ({
          value: c.intCountyId,
          label: c.strCounty,
        }))
      )
    })
  }, [selectedHighway])

  useEffect(() => {
    if (!selectedHighway || !selectedCounty) {
      setSegmentRows([])
      return
    }

    getSegmentsWithRMAndDisplacement(
      selectedHighway.highwayId,
      selectedHighway.roadbedId,
      selectedCounty.value,
      selectedResource
    ).then(setSegmentRows)

  }, [selectedHighway, selectedCounty, selectedResource])

  useEffect(() => {
    if (!segmentRows.length) {
      setBeginRMOptions([])
      return
    }

    // Build unique composite RM + suffix options
    const map = new Map<string, { value: string; label: string }>()

    segmentRows.forEach(s => {
      const rm = Number(s.intRMStart)
      const suffix = s.chrRMStartSuffix ?? ""

      if (!Number.isFinite(rm)) return

      const key = `${rm}|${suffix}`

      if (!map.has(key)) {
        map.set(key, {
          value: key,
          label: `${rm}${suffix}`,
        })
      }
    })

    const options = Array.from(map.values()).sort((a, b) => {
      const [rmA, sufA] = a.value.split("|")
      const [rmB, sufB] = b.value.split("|")

      const diff = Number(rmA) - Number(rmB)
      return diff !== 0 ? diff : sufA.localeCompare(sufB)
    })

    setBeginRMOptions(options)
  }, [segmentRows])

  const beginRMDisplaceOptions = useMemo(() => {
    if (!segmentRows.length) return []

    // composite keys like "628|A"
    const beginSet = new Set(selectedBeginRM.map(x => x.value))

    const filtered =
      beginSet.size === 0
        ? segmentRows
        : segmentRows.filter(s => {
          const key = `${s.intRMStart}|${s.chrRMStartSuffix ?? ""}`
          return beginSet.has(key)
        })

    const uniqueDisp = [...new Set(
      filtered.map(s => Number(s.fltDispStart))
    )]
      .filter(Number.isFinite)
      .sort((a, b) => a - b)

    return uniqueDisp.map(v => ({
      value: v,
      label: String(v),
    }))
  }, [segmentRows, selectedBeginRM])

  const endRMOptions = useMemo(() => {
    if (!segmentRows.length) return []

    // Begin uses composite keys (string)
    const beginSet = new Set(selectedBeginRM.map(x => x.value))

    // displacement still numeric
    const beginDispSet = new Set(
      selectedBeginRMDisplace.map(x => Number(x.value)).filter(Number.isFinite)
    )

    const filtered = segmentRows.filter(s => {
      const beginKey = `${s.intRMStart}|${s.chrRMStartSuffix ?? ""}`
      const dispStart = Number(s.fltDispStart)

      const matchBegin =
        beginSet.size === 0 || beginSet.has(beginKey)

      const matchBeginDisp =
        beginDispSet.size === 0 || beginDispSet.has(dispStart)

      return matchBegin && matchBeginDisp
    })

    // Build unique composite END RM keys
    const map = new Map<string, { value: string; label: string }>()

    filtered.forEach(s => {
      const rm = Number(s.intRMEnd)
      const suffix = s.chrRMEndSuffix ?? ""

      if (!Number.isFinite(rm)) return

      const key = `${rm}|${suffix}`

      if (!map.has(key)) {
        map.set(key, {
          value: key,
          label: `${rm}${suffix}`,
        })
      }
    })

    const options = Array.from(map.values()).sort((a, b) => {
      const [rmA, sufA] = a.value.split("|")
      const [rmB, sufB] = b.value.split("|")

      const diff = Number(rmA) - Number(rmB)
      return diff !== 0 ? diff : sufA.localeCompare(sufB)
    })

    return options
  }, [segmentRows, selectedBeginRM, selectedBeginRMDisplace])

  const endRMDisplaceOptions = useMemo(() => {
    if (!segmentRows.length) return []

    // RM sets are composite string keys
    const beginSet = new Set(selectedBeginRM.map(x => x.value))
    const endSet = new Set(selectedEndRM.map(x => x.value))

    // displacement stays numeric
    const beginDispSet = new Set(
      selectedBeginRMDisplace.map(x => Number(x.value)).filter(Number.isFinite)
    )

    const filtered = segmentRows.filter(s => {
      const beginKey = `${s.intRMStart}|${s.chrRMStartSuffix ?? ""}`
      const endKey = `${s.intRMEnd}|${s.chrRMEndSuffix ?? ""}`
      const dispStart = Number(s.fltDispStart)

      const matchBegin =
        beginSet.size === 0 || beginSet.has(beginKey)

      const matchBeginDisp =
        beginDispSet.size === 0 || beginDispSet.has(dispStart)

      const matchEnd =
        endSet.size === 0 || endSet.has(endKey)

      return matchBegin && matchBeginDisp && matchEnd
    })

    const uniqueDispEnd = [...new Set(
      filtered.map(s => Number(s.fltDispEnd))
    )]
      .filter(Number.isFinite)
      .sort((a, b) => a - b)

    return uniqueDispEnd.map(v => ({
      value: v,
      label: String(v),
    }))
  }, [segmentRows, selectedBeginRM, selectedBeginRMDisplace, selectedEndRM])
  // Add reset functions for when parent filters change
  useEffect(() => {
    // Reset dependent filters when highway changes
    if (selectedHighway) {
      setSelectedBeginRM([])
      setSelectedEndRM([])
      setSelectedBeginRMDisplace([])
      setSelectedEndRMDisplace([])
    }
  }, [selectedHighway])

  useEffect(() => {
    // Reset dependent filters when county changes
    if (selectedCounty) {
      setSelectedBeginRM([])
      setSelectedEndRM([])
      setSelectedBeginRMDisplace([])
      setSelectedEndRMDisplace([])
    }
  }, [selectedCounty])

  useEffect(() => {
    // Reset dependent filters when begin RM changes
    if (selectedBeginRM.length > 0) {
      setSelectedEndRM([])
      setSelectedBeginRMDisplace([])
      setSelectedEndRMDisplace([])
    }
  }, [selectedBeginRM])

  useEffect(() => {
    // Reset dependent filters when end RM changes
    if (selectedEndRM.length > 0) {
      setSelectedEndRMDisplace([])
    }
  }, [selectedEndRM])

  useEffect(() => {
    // Reset end displacement when begin displacement changes
    if (selectedBeginRMDisplace.length > 0) {
      setSelectedEndRMDisplace([])
    }
  }, [selectedBeginRMDisplace])
  // ==============================================================================================================
  const applyFilters = () => {
    setIsLoading(true)
    setInitialLoading(false)

    // Apply filters directly without debounce or requestAnimationFrame
    const filteredSegmentRows = segmentRows.filter((segment) => {
      const beginRMKey = `${segment.intRMStart}|${segment.chrRMStartSuffix ?? ""}`;
      const endRMKey = `${segment.intRMEnd}|${segment.chrRMEndSuffix ?? ""}`;
      const beginDisp = Number(segment.fltDispStart);
      const endDisp = Number(segment.fltDispEnd);

      // Check if the segment should be included based on selected filters
      const matchBeginRM = selectedBeginRM.some((item) => item.value === beginRMKey);
      const matchEndRM = selectedEndRM.some((item) => item.value === endRMKey);
      const matchBeginDisp = selectedBeginRMDisplace.some((item) => item.value === String(beginDisp));
      const matchEndDisp = selectedEndRMDisplace.some((item) => item.value === String(endDisp));

      // Apply all the conditions to filter the segment rows
      return (
        (selectedBeginRM.length === 0 || matchBeginRM) &&
        (selectedEndRM.length === 0 || matchEndRM) &&
        (selectedBeginRMDisplace.length === 0 || matchBeginDisp) &&
        (selectedEndRMDisplace.length === 0 || matchEndDisp)
      );
    });

    console.log("Applying filters with segment IDs:", filteredSegmentRows.map(s => s.intSegmentId))
    getPmisYearlyScores(
      selectedResource,
      filteredSegmentRows.length ? filteredSegmentRows.map(s => s.intSegmentId) : []
    )
      .then(setScores)
      .finally(() => {
        setIsLoading(false)
        setInitialLoading(false)
      })
  }

  useEffect(() => {
    setIsLoading(true)

    getPmisYearlyScores(
      selectedResource,
      []
    )
      .then(setScores)
      .finally(() => {
        setIsLoading(false)
        setInitialLoading(false)
      })

  }, [])

  const computedData = scores

  const getLatestYearData = useCallback(<T extends { effYear: number }>(rows: T[]) => {
    if (!rows?.length) return null

    // backend already sorted ascending → last row is newest
    return rows[rows.length - 1]
  }, [])


  // Reset all filters
  const resetFilters = useCallback(() => {
    setInitialLoading(true)
    setSelectedHighway(null)
    setSelectedBeginRM([])
    setSelectedEndRM([])
    setSelectedBeginRMDisplace([])
    setSelectedEndRMDisplace([])
  }, [])


  // Map view reference for zooming
  const mapViewRef = useRef<MapView | null>(null)
  const pmisLayerRef = useRef<GeoJSONLayer | null>(null)

  // Add this effect to connect local loading states to global loading
  useEffect(() => {
    setLoading(initialLoading || isLoading)

    // Clean up when component unmounts
    return () => {
      setLoading(false)
    }
  }, [initialLoading, isLoading, setLoading])


  // Implemented exportToCSV function
  function exportToCSV(event: React.MouseEvent<HTMLButtonElement>): void {
    if (!computedData || computedData.length === 0) {
      alert("No data to export. Please apply filters first.")
      return
    }

    setIsExporting(true) // Start loading

    try {
      // Create CSV header based on data type
      const headers = ["Year", "Condition_Score", "Distress_Score", "Ride_Score"]

      // Add specific distress headers based on current view
      if (showCRCP) {
        headers.push("ACP_Patches_per_Mile", "PCC_Patches_per_Mile", "Spalled_Cracks_per_Mile", "Punchouts_per_Mile")
      } else {
        headers.push(
          "Failed_Joints_per_Mile",
          "Failures_per_Mile",
          "Longitudinal_Cracks_per_Mile",
          "PCC_Patches_per_Mile",
          "Shattered_Slabs_per_Mile",
        )
      }

      // Create CSV rows from data
      const csvRows = [headers.join(",")]

      computedData.forEach((d) => {
        if (!d) return

        const rowData = [
          d.effYear,
          d.weightedConditionScore.toFixed(2),
          d.weightedDistressScore.toFixed(2),
          d.weightedRideScore.toFixed(2),
        ]

        csvRows.push(rowData.join(","))
      })

      // Create and download the CSV file
      const csvString = csvRows.join("\n")
      const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" })

      // Create filename with current filters
      const highwayText = selectedHighway ? `_Highway_${selectedHighway.label}` : ""
      const dateStr = new Date().toISOString().split("T")[0]
      const filename = `PMIS_Data${highwayText}_${showCRCP ? "CRCP" : "JCP"}_${dateStr}.csv`

      // Create download link and trigger click
      const link = document.createElement("a")
      link.href = URL.createObjectURL(blob)
      link.download = filename
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(link.href)

      setIsExporting(false) // End loading
    } catch (error) {
      console.error("Error exporting data to CSV:", error)
      alert("Error exporting data. Please try again.")
      setIsExporting(false) // End loading
    }
  }

  // Keep basic shared layout properties
  const baseChartLayout = {
    autosize: true,
    margin: {
      r: 50,
      t: 100,
      b: 60,
      l: 60,
    },
    paper_bgcolor: "rgba(0,0,0,0)",
    plot_bgcolor: "rgba(0,0,0,0)",
  }

  // Modify the openMapModal function to ensure we never try to open the map without a highway
  const openMapModal = () => {
    if (selectedHighway) {
      setShowMapModal(true)
    }
  }

  // Function to close the map modal
  const closeMapModal = () => {
    setShowMapModal(false)
  };

  // Set the first county as default when highway changes
  useEffect(() => {
    if (selectedHighway && countyOptions.length > 0) {
      setSelectedCounty(countyOptions[0])
    } else {
      setSelectedCounty(null)
    }
  }, [selectedHighway, countyOptions])

  // Create PMIS layer configuration - memoized to avoid recreating on every render
  const pmisLayer = useMemo(() => {
    if (!showMapModal) return null

    const popupTemplate = new PopupTemplate({
      title: "<span style='color:rgb(11, 12, 12);'>PMIS Feature Info</span>",
      content: `
        <b>Highway:</b> {TX_SIGNED_HIGHWAY_RDBD_ID}<br>
        <b>Year:</b> {EFF_YEAR}<br>
        <b>Begin RM:</b> {TX_BEG_REF_MARKER_NBR} + {TX_BEG_REF_MRKR_DISP}<br>
        <b>End RM:</b> {TX_END_REF_MARKER_NBR} + {TX_END_REF_MARKER_DISP}<br>
        <b>Length:</b> {TX_LENGTH} miles<br>  
        <b>AADT:</b> {TX_AADT_CURRENT}<br>
        <b>Distress:</b> {TX_DISTRESS_SCORE}<br>
        <b>Condition:</b> {TX_CONDITION_SCORE}<br>
        <b>Ride:</b> {TX_RIDE_SCORE}
      `,
    })

    const layer = new GeoJSONLayer({
      id: 'pmis-geojson',
      url: `${routePublic}/files/results_dfo_highway/pmis_lines_2022.geojson`,
      title: "PMIS Data",
      popupTemplate,
      outFields: ["*"],
      renderer: {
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
          {
            value: "Invalid",
            label: "Invalid",
            symbol: {
              type: "simple-line",
              color: "rgba(200, 200, 200, 0.5)",
              width: 2,
            },
          },
          {
            value: "Very Poor",
            label: "Very Poor",
            symbol: { type: "simple-line", color: "rgba(239, 68, 68, 0.3)", width: 2 },
          },
          {
            value: "Poor",
            label: "Poor",
            symbol: { type: "simple-line", color: "rgba(249, 115, 22, 0.3)", width: 2 },
          },
          {
            value: "Fair",
            label: "Fair",
            symbol: { type: "simple-line", color: "rgba(234, 179, 8, 0.3)", width: 2 },
          },
          {
            value: "Good",
            label: "Good",
            symbol: { type: "simple-line", color: "rgba(34, 197, 94, 0.3)", width: 2 },
          },
          {
            value: "Very Good",
            label: "Very Good",
            symbol: { type: "simple-line", color: "rgba(21, 128, 61, 0.3)", width: 2 },
          },
        ],
      },
    })

    pmisLayerRef.current = layer
    return layer
  }, [showMapModal])

  // Zoom to highway and county using shared utility
  const zoomToHighwayCounty = useCallback((view: MapView, highway: string, county: string) => {
    if (!highway || !view || !pmisLayerRef.current) return
    zoomToHwyCnty(view, pmisLayerRef.current, highway, county)
  }, [])

  // Handle map loaded
  const handleMapLoaded = useCallback((_map: any, view: MapView) => {
    mapViewRef.current = view

    // Wait for PMIS layer to load, then zoom
    if (selectedHighway && selectedCounty) {
      const pmisLayer = view.map.allLayers.find((layer) => layer.title === "PMIS Data") as GeoJSONLayer
      if (pmisLayer) {
        pmisLayerRef.current = pmisLayer
        pmisLayer.when(() => {
          zoomToHighwayCounty(view, selectedHighway.label, selectedCounty.label)
        })
      }
    }
  }, [selectedHighway, selectedCounty, zoomToHighwayCounty])

  // Update zoom when highway or county changes
  useEffect(() => {
    if (mapViewRef.current && selectedHighway && selectedCounty && pmisLayerRef.current) {
      zoomToHighwayCounty(mapViewRef.current, selectedHighway.label, selectedCounty.label)
    }
  }, [selectedHighway, selectedCounty, zoomToHighwayCounty])

  return (
    <div className="h-full overflow-x-hidden w-full max-w-full">
      <section className="h-full overflow-auto px-0.5 md:px-4 py-1 md:py-4 w-full max-w-full">
        <div className="flex flex-col gap-y-1.5 md:gap-y-3 w-full max-w-full">
          {initialLoading ? (
            <div className="flex flex-col items-center justify-center h-[400px]"></div>
          ) : (
            <div className="flex flex-col items-center gap-y-1.5 md:gap-y-4">
              <div className="flex flex-col items-center w-full max-w-6xl">
                {/* Header section with title - Hidden on mobile */}
                <div className="block bg-white border rounded-lg p-4 shadow-sm max-w-7xl w-full mx-auto">
                  <div className="flex items-center gap-2 mb-3">
                    <h2 className="text-base font-semibold">Filters</h2>
                    <div className="relative group">
                      <div className="w-4 h-4 rounded-full bg-gray-200 flex items-center justify-center cursor-help text-gray-600 hover:bg-gray-300 transition-colors">
                        <span className="text-xs font-bold">i</span>
                      </div>
                      <div className="absolute left-0 top-full mt-2 w-72 bg-white shadow-lg rounded-lg p-3 text-xs text-gray-700 invisible group-hover:visible opacity-0 group-hover:opacity-100 transition-opacity z-10 border border-gray-200">
                        <p className="mb-1">
                          <strong>Filter Selection Guide</strong>
                        </p>
                        <p className="mb-1">Select filters in the following order:</p>
                        <ol className="list-decimal pl-4 mb-1">
                          <li>
                            Select <strong>Highway</strong>
                          </li>
                          <li>
                            Select <strong>Begin RM</strong>
                          </li>
                          <li>
                            Select <strong>Begin Displacement</strong>
                          </li>
                          <li>
                            Select <strong>End RM</strong>
                          </li>
                          <li>
                            Select <strong>End Displacement</strong>
                          </li>
                        </ol>
                        <p>Then click &quot;Apply Filters&quot; to generate the chart.</p>
                      </div>
                    </div>
                  </div>

                  {/* Filter grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 mb-4">
                    {/* Highway filter */}
                    <div className="flex flex-col">
                      <label className="block text-lg font-semibold mb-1">Highway</label>
                      <Select
                        isClearable
                        className="basic-single"
                        options={highwayOptions}
                        value={selectedHighway}
                        onChange={(option: any) => {
                          setSelectedHighway(option ? option : null)
                          // Reset all dependent filters
                          setSelectedBeginRM([])
                          setSelectedBeginRMDisplace([])
                          setSelectedEndRM([])
                          setSelectedEndRMDisplace([])

                          // Auto-open map modal when highway is selected
                          if (option?.value) {
                            // Small delay to ensure state is updated
                            setTimeout(() => openMapModal(), 100)
                          }
                        }}
                        placeholder="Select Highway"
                      />
                      {selectedHighway && (
                        <div className="text-xs mt-0.5 text-blue-600 truncate">Selected: {selectedHighway.label}</div>
                      )}
                    </div>

                    {/* County filter - Add this new filter */}
                    {selectedHighway && (
                      <div className="flex flex-col">
                        <label className="block text-lg font-semibold mb-1">County</label>
                        <Select
                          className="basic-single"
                          options={countyOptions}
                          value={selectedCounty}
                          onChange={(option: any) => {
                            setSelectedCounty(option ? option : null)
                          }}
                          placeholder="Select County"
                        />
                        {selectedCounty && (
                          <div className="text-xs mt-0.5 text-blue-600 truncate">
                            Selected: {selectedCounty.label}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Begin Reference Marker filter */}
                    <div className="flex flex-col">
                      <label className="block text-lg font-semibold mb-1">Begin RM</label>
                      <Select
                        isMulti
                        isDisabled={!selectedHighway}
                        closeMenuOnSelect={false}
                        hideSelectedOptions={false}
                        components={{ MenuList, Option }}
                        className="multi-select"
                        options={beginRMOptions}
                        value={selectedBeginRM}
                        onChange={(option: any) => {
                          setSelectedBeginRM(option ? option : null)
                          setSelectedBeginRMDisplace([])
                          setSelectedEndRM([])
                          setSelectedEndRMDisplace([])
                        }}
                        placeholder={!selectedHighway ? "Select Highway" : "Select Begin RM"}
                      />
                      {selectedBeginRM.length > 0 && (
                        <div className="text-xs mt-1 text-blue-600">
                          Selected: {formatSelectedValues(selectedBeginRM, beginRMOptions)}
                        </div>
                      )}
                    </div>

                    {/* Begin Displacement filter */}
                    <div className="flex flex-col">
                      <label className="block text-lg font-semibold mb-1">Begin Displacement</label>
                      <Select
                        isMulti
                        isDisabled={!selectedHighway || selectedBeginRM.length === 0} // Disable if previous filters not selected
                        closeMenuOnSelect={false}
                        hideSelectedOptions={false}
                        components={{ MenuList, Option }}
                        className="multi-select"
                        options={beginRMDisplaceOptions}
                        value={selectedBeginRMDisplace}
                        onChange={(option: any) => {
                          setSelectedBeginRMDisplace(option ? option : null)
                          setSelectedEndRM([])
                          setSelectedEndRMDisplace([])
                        }}
                        placeholder={
                          !selectedHighway
                            ? "Select Highway"
                            : !selectedBeginRM.length
                              ? "Select Begin RM"
                              : "Select Begin Displacement"
                        }
                      />
                      {selectedBeginRMDisplace.length > 0 && (
                        <div className="text-xs mt-1 text-blue-600">
                          Selected: {formatSelectedValues(selectedBeginRMDisplace, beginRMDisplaceOptions)}
                        </div>
                      )}
                    </div>

                    {/* End Reference Marker filter */}
                    <div className="flex flex-col">
                      <label className="block text-lg font-semibold mb-1">End RM</label>
                      <Select
                        isMulti
                        isDisabled={
                          !selectedHighway || selectedBeginRM.length === 0 || selectedBeginRMDisplace.length === 0
                        }
                        closeMenuOnSelect={false}
                        hideSelectedOptions={false}
                        components={{ MenuList, Option }}
                        className="multi-select"
                        options={endRMOptions}
                        value={selectedEndRM}
                        onChange={(option: any) => {
                          setSelectedEndRM(option ? option : null)
                          setSelectedEndRMDisplace([])
                        }}
                        placeholder={
                          !selectedHighway
                            ? "Select Highway"
                            : !selectedBeginRM.length
                              ? "Select Begin RM"
                              : !selectedBeginRMDisplace.length
                                ? "Select Begin Displacement"
                                : "Select End RM"
                        }
                      />
                      {selectedEndRM.length > 0 && (
                        <div className="text-xs mt-1 text-blue-600">
                          Selected: {formatSelectedValues(selectedEndRM, endRMOptions)}
                        </div>
                      )}
                    </div>

                    {/* End Displacement filter */}
                    <div className="flex flex-col">
                      <label className="block text-lg font-semibold mb-1">End Displacement</label>
                      <Select
                        isMulti
                        isDisabled={
                          !selectedHighway ||
                          selectedBeginRM.length === 0 ||
                          selectedBeginRMDisplace.length === 0 ||
                          selectedEndRM.length === 0
                        }
                        closeMenuOnSelect={false}
                        hideSelectedOptions={false}
                        components={{ MenuList, Option }}
                        className="multi-select"
                        options={endRMDisplaceOptions}
                        value={selectedEndRMDisplace}
                        onChange={(option: any) => {
                          setSelectedEndRMDisplace(option ? option : null)
                        }}
                        placeholder={
                          !selectedHighway
                            ? "Select Highway"
                            : !selectedBeginRM.length
                              ? "Select Begin RM"
                              : !selectedBeginRMDisplace.length
                                ? "Select Begin Displacement"
                                : !selectedEndRM.length
                                  ? "Select End RM"
                                  : "Select End Displacement"
                        }
                      />
                      {selectedEndRMDisplace.length > 0 && (
                        <div className="text-xs mt-1 text-blue-600">
                          Selected: {formatSelectedValues(selectedEndRMDisplace, endRMDisplaceOptions)}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div className="flex flex-wrap justify-center gap-2 mt-2">
                    <button
                      onClick={applyFilters}
                      className="px-3 py-1 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50 transition-colors flex items-center gap-1 h-8"
                      disabled={isLoading}
                    >
                      {isLoading ? (
                        <>
                          <svg
                            className="animate-spin h-3 w-3 text-white mr-1"
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                          >
                            <circle
                              className="opacity-25"
                              cx="12"
                              cy="12"
                              r="10"
                              stroke="currentColor"
                              strokeWidth="4"
                            ></circle>
                            <path
                              className="opacity-75"
                              fill="currentColor"
                              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                            ></path>
                          </svg>
                          Loading...
                        </>
                      ) : (
                        "Apply Filters"
                      )}
                    </button>

                    <button
                      onClick={resetFilters}
                      className="px-3 py-1 bg-gray-200 text-gray-700 text-sm font-medium rounded-md hover:bg-gray-300 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-opacity-50 transition-colors h-8"
                    >
                      Reset
                    </button>

                    {/* Add View on Map button */}
                    <button
                      onClick={openMapModal}
                      className={`px-3 py-1 bg-indigo-600 text-white text-sm font-medium rounded-md hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-opacity-50 transition-colors flex items-center gap-1 h-8 ${!selectedHighway ? "opacity-50 cursor-not-allowed" : ""}`}
                      disabled={!selectedHighway}
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="h-4 w-4"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7"
                        />
                      </svg>
                      View on Map
                    </button>

                    <button
                      onClick={exportToCSV}
                      className="px-3 py-1 bg-green-600 text-white text-sm rounded-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-opacity-50 transition-colors flex items-center gap-1 h-8"
                      disabled={!computedData || computedData.length === 0 || isExporting}
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="12"
                        height="12"
                        fill="currentColor"
                        viewBox="0 0 16 16"
                      >
                        <path d="M.5 9.9a.5.5 0 0 1 .5.5v2.5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-2.5a.5.5 0 0 1 1 0v2.5a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2v-2.5a.5.5 0 0 1 .5-.5z" />
                        <path d="M7.646 11.854a.5.5 0 0 0 .708 0l3-3a.5.5 0 0 0-.708-.708L8.5 10.293V1.5a.5.5 0 0 0-1 0v8.793L5.354 8.146a.5.5 0 1 0-.708.708l3 3z" />
                      </svg>
                      Export
                    </button>
                  </div>
                </div>

                {/* Summary section */}
                <div className="bg-white border rounded-lg p-0.5 md:p-4 shadow-sm max-w-7xl w-full mx-auto overflow-visible">
                  <div className="flex items-center gap-1.5 md:gap-2 mb-0.5 md:mb-2">
                    <h2 className="text-sm md:text-lg font-semibold">Summary</h2>
                    <div className="relative group">
                      <div className="w-5 h-5 rounded-full bg-gray-200 flex items-center justify-center cursor-help text-gray-600 hover:bg-gray-300 transition-colors">
                        <span className="text-xs font-bold">i</span>
                      </div>
                      <div className="absolute left-0 top-full mt-2 w-96 bg-white shadow-lg rounded-lg p-3 text-sm text-gray-700 invisible group-hover:visible opacity-0 group-hover:opacity-100 transition-opacity z-10 border border-gray-200">
                        <p className="mb-2"><strong>PMIS Data Summary</strong></p>
                        <p className="mb-2">This summary displays metrics for the selected highway segments:</p>
                        <ul className="list-disc pl-5 mb-2">
                          <li><span className="text-green-700 font-medium">Condition Score</span>: Weighted by segment length</li>
                          <li><span className="text-blue-700 font-medium">Distress Score</span>: Weighted by segment length</li>
                          <li><span className="text-red-700 font-medium">Ride Score</span>: Weighted by segment length</li>
                          <li><span className="text-gray-700 font-medium">Distress Metrics</span>: Counts per mile</li>
                        </ul>
                        <p className="mt-3 mb-1 font-medium">How these scores are calculated:</p>
                        <p>• All scores shown are from the most recent year data ({computedData.length ? getLatestYearData(computedData)?.effYear : "N/A"})</p>
                        <p>• Condition, Distress, and Ride scores are weighted by segment length using the formula:</p>
                        <p className="font-mono bg-gray-100 p-1 my-1 rounded text-xs">Weighted Score = (Σ (Score × Segment Length)) / (Σ Segment Length)</p>
                        <p>• Distress metrics (patches, cracks, etc.) represent counts per mile for the latest year:</p>
                        <p className="font-mono bg-gray-100 p-1 my-1 rounded text-xs">Distress per Mile = (Σ Distresses) / (Σ Length)</p>
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-gray-500 mb-2 md:mb-4 hidden md:block">Currently viewing <span className="font-medium">{showCRCP ? "CRCP" : "JCP"}</span> metrics. Use the toggle below the gauges to switch.</p>
                  <div className="grid grid-cols-3 md:grid-cols-1 lg:grid-cols-3 gap-0.5 md:gap-4 mb-2 md:mb-4">
                    {/* Condition Score Card */}
                    <div
                      className="bg-green-50 p-0.5 md:p-3 rounded relative min-w-0"
                      onMouseEnter={() => setShowTooltip((prev) => ({ ...prev, condition: true }))}
                      onMouseLeave={() => setShowTooltip((prev) => ({ ...prev, condition: false }))}
                    >
                      <div className="text-[9px] md:text-sm text-gray-500 leading-tight">Latest Condition Score</div>
                      <div className="text-[8px] md:text-xs text-gray-500 mt-0.5 md:mt-1 hidden md:block">
                        {computedData.length ? getLatestYearData(computedData)?.effYear : ""}
                      </div>

                      {/* Tooltip for condition score */}
                      <div className="absolute top-0 left-full ml-2 hidden md:block">
                        <RatingCriteriaTooltip visible={showTooltip.condition} />
                      </div>

                      {/* Add condition score gauge */}
                      {computedData.length > 0 ? (
                        <div className="h-[60px] md:h-[120px] mt-1 md:mt-2">
                          <Plot
                            data={[
                              {
                                type: "indicator",
                                mode: "gauge+number",
                                value: getLatestYearData(computedData)?.weightedConditionScore || 0,
                                gauge: {
                                  axis: {
                                    range: [0, 100],
                                    tickwidth: 1,
                                    tickvals: [0, 35, 50, 70, 90, 100],
                                    ticktext: ["0", "35", "50", "70", "90", "100"],
                                    tickfont: { size: isMobile ? 6 : 9 },
                                    tickangle: 0,
                                    visible: true,
                                    showticklabels: true,
                                    tickmode: "array",
                                    ticklen: isMobile ? 3 : 5,
                                    tickcolor: "black",
                                  },
                                  bar: { color: "black", thickness: 0.2 },
                                  bgcolor: "white",
                                  borderwidth: 1,
                                  bordercolor: "lightgray",
                                  steps: [
                                    { range: [0, 35], color: "rgb(239, 68, 68)" }, // Very Poor
                                    { range: [35, 50], color: "rgb(249, 115, 22)" }, // Poor
                                    { range: [50, 70], color: "rgb(234, 179, 8)" }, // Fair
                                    { range: [70, 90], color: "rgb(34, 197, 94)" }, // Good
                                    { range: [90, 100], color: "rgb(21, 128, 61)" }, // Very Good
                                  ],
                                },
                                number: {
                                  font: {
                                    size: isMobile ? 12 : undefined,
                                    color: (() => {
                                      const score = getLatestYearData(computedData)?.weightedConditionScore || 0
                                      const category = getScoreCategory("condition", score)
                                      return getCategoryColor(category)
                                    })(),
                                  },
                                  valueformat: ".1f",
                                  suffix: "",
                                },
                              },
                            ]}
                            layout={{
                              margin: isMobile
                                ? { t: 5, r: 15, l: 30, b: 15 }
                                : { t: 20, r: 60, l: 60, b: 40 },
                              paper_bgcolor: "rgba(0,0,0,0)",
                              annotations: [
                                {
                                  x: 0.5,
                                  y: isMobile ? 0.05 : 0.1,
                                  text: (() => {
                                    const score = getLatestYearData(computedData)?.weightedConditionScore || 0
                                    return getScoreCategory("condition", score)
                                  })(),
                                  font: {
                                    size: isMobile ? 8 : 14,
                                    color: (() => {
                                      const score = getLatestYearData(computedData)?.weightedConditionScore || 0
                                      const category = getScoreCategory("condition", score)
                                      return getCategoryColor(category)
                                    })(),
                                  },
                                  showarrow: false,
                                  xref: "paper",
                                  yref: "paper",
                                  xanchor: "center",
                                  yanchor: "top",
                                },
                              ],
                              ...(isMobile ? {
                                gauge: {
                                  axis: {
                                    tickfont: { size: 6 },
                                    ticklen: 3,
                                  },
                                },
                                number: {
                                  font: { size: 12 },
                                },
                              } : {}),
                            }}
                            config={{ displayModeBar: false, responsive: true }}
                            style={{ width: "100%", height: "100%" }}
                          />
                        </div>
                      ) : (
                        <div className="h-[120px] mt-2 flex items-center justify-center">
                          <p className="text-gray-500">Loading...</p>
                        </div>
                      )}
                    </div>

                    {/* Distress Score Card */}
                    <div
                      className="bg-blue-50 p-0.5 md:p-3 rounded relative min-w-0"
                      onMouseEnter={() => setShowTooltip((prev) => ({ ...prev, distress: true }))}
                      onMouseLeave={() => setShowTooltip((prev) => ({ ...prev, distress: false }))}
                    >
                      <div className="text-[9px] md:text-sm text-gray-500 leading-tight">Latest Distress Score</div>
                      <div className="text-[8px] md:text-xs text-gray-500 mt-0.5 md:mt-1 hidden md:block">
                        {computedData.length ? getLatestYearData(computedData)?.effYear : ""}
                      </div>

                      {/* Tooltip for distress score */}
                      <div className="absolute top-0 left-full ml-2 hidden md:block">
                        <RatingCriteriaTooltip visible={showTooltip.distress} />
                      </div>

                      {/* Distress score  */}
                      {computedData.length > 0 ? (
                        <div className="h-[60px] md:h-[120px] mt-1 md:mt-2">
                          <Plot
                            data={[
                              {
                                type: "indicator",
                                mode: "gauge+number",
                                value: getLatestYearData(computedData)?.weightedDistressScore || 0,
                                gauge: {
                                  axis: {
                                    range: [0, 100],
                                    tickwidth: 1,
                                    tickvals: [0, 60, 70, 80, 90, 100],
                                    ticktext: ["0", "60", "70", "80", "90", "100"],
                                    tickfont: { size: isMobile ? 6 : 9 },
                                    tickangle: 0,
                                    visible: true,
                                    showticklabels: true,
                                    tickmode: "array",
                                    ticklen: isMobile ? 3 : 5,
                                    tickcolor: "black",
                                  },
                                  bar: { color: "black", thickness: 0.2 },
                                  bgcolor: "white",
                                  borderwidth: 1,
                                  bordercolor: "lightgray",
                                  steps: [
                                    { range: [0, 60], color: "rgb(239, 68, 68)" },
                                    { range: [60, 70], color: "rgb(249, 115, 22)" },
                                    { range: [70, 80], color: "rgb(234, 179, 8)" },
                                    { range: [80, 90], color: "rgb(34, 197, 94)" },
                                    { range: [90, 100], color: "rgb(21, 128, 61)" },
                                  ],
                                },
                                number: {
                                  font: {
                                    size: isMobile ? 12 : undefined,
                                    color: (() => {
                                      const score = getLatestYearData(computedData)?.weightedDistressScore || 0
                                      const category = getScoreCategory("distress", score)
                                      return getCategoryColor(category)
                                    })(),
                                  },
                                  valueformat: ".1f",
                                  suffix: "",
                                },
                              },
                            ]}
                            layout={{
                              margin: isMobile
                                ? { t: 5, r: 15, l: 30, b: 15 }
                                : { t: 20, r: 60, l: 60, b: 40 },
                              paper_bgcolor: "rgba(0,0,0,0)",
                              annotations: [
                                {
                                  x: 0.5,
                                  y: isMobile ? 0.05 : 0.1,
                                  text: (() => {
                                    const score = getLatestYearData(computedData)?.weightedDistressScore || 0
                                    return getScoreCategory("distress", score)
                                  })(),
                                  font: {
                                    size: isMobile ? 8 : 14,
                                    color: (() => {
                                      const score = getLatestYearData(computedData)?.weightedDistressScore || 0
                                      const category = getScoreCategory("distress", score)
                                      return getCategoryColor(category)
                                    })(),
                                  },
                                  showarrow: false,
                                  xref: "paper",
                                  yref: "paper",
                                  xanchor: "center",
                                  yanchor: "top",
                                },
                              ],
                              ...(isMobile ? {
                                gauge: {
                                  axis: {
                                    tickfont: { size: 6 },
                                    ticklen: 3,
                                  },
                                },
                                number: {
                                  font: { size: 12 },
                                },
                              } : {}),
                            }}
                            config={{ displayModeBar: false, responsive: true }}
                            style={{ width: "100%", height: "100%" }}
                          />
                        </div>
                      ) : (
                        <div className="h-[120px] mt-2 flex items-center justify-center">
                          <p className="text-gray-500">Loading...</p>
                        </div>
                      )}
                    </div>

                    {/* Ride Score Card  */}
                    <div
                      className="bg-red-50 p-0.5 md:p-3 rounded relative min-w-0"
                      onMouseEnter={() => setShowTooltip((prev) => ({ ...prev, ride: true }))}
                      onMouseLeave={() => setShowTooltip((prev) => ({ ...prev, ride: false }))}
                    >
                      <div className="text-[9px] md:text-sm text-gray-500 leading-tight">Latest Ride Score</div>
                      <div className="text-[8px] md:text-xs text-gray-500 mt-0.5 md:mt-1 hidden md:block">
                        {computedData.length ? getLatestYearData(computedData)?.effYear : ""}
                      </div>

                      {/* Tooltip for ride score (moved to left side) */}
                      <div className="absolute top-0 right-full mr-4 hidden md:block">
                        <RatingCriteriaTooltip visible={showTooltip.ride} />
                      </div>

                      {/* Updated ride score gauge */}
                      {computedData.length > 0 ? (
                        <div className="h-[60px] md:h-[120px] mt-1 md:mt-2">
                          <Plot
                            data={[
                              {
                                type: "indicator",
                                mode: "gauge+number",
                                value: getLatestYearData(computedData)?.weightedRideScore || 0,
                                gauge: {
                                  axis: {
                                    range: [0, 5],
                                    tickwidth: 1,
                                    tickvals: [0, 1, 2, 3, 4, 5],
                                    ticktext: ["0", "1", "2", "3", "4", "5"],
                                    tickfont: { size: isMobile ? 6 : 9 },
                                    tickangle: 0,
                                    visible: true,
                                    showticklabels: true,
                                    tickmode: "array",
                                    ticklen: isMobile ? 3 : 5,
                                    tickcolor: "black",
                                  },
                                  bar: { color: "black", thickness: 0.2 },
                                  bgcolor: "white",
                                  borderwidth: 1,
                                  bordercolor: "lightgray",
                                  steps: [
                                    { range: [0, 1], color: "rgb(239, 68, 68)" },
                                    { range: [1, 2], color: "rgb(249, 115, 22)" },
                                    { range: [2, 3], color: "rgb(234, 179, 8)" },
                                    { range: [3, 4], color: "rgb(34, 197, 94)" },
                                    { range: [4, 5], color: "rgb(21, 128, 61)" },
                                  ],
                                },
                                number: {
                                  font: {
                                    size: isMobile ? 12 : undefined,
                                    color: (() => {
                                      const score = getLatestYearData(computedData)?.weightedRideScore || 0
                                      const category = getScoreCategory("ride", score)
                                      return getCategoryColor(category)
                                    })(),
                                  },
                                  valueformat: ".2f",
                                  suffix: "",
                                },
                              },
                            ]}
                            layout={{
                              margin: isMobile
                                ? { t: 5, r: 15, l: 30, b: 15 }
                                : { t: 20, r: 60, l: 60, b: 40 },
                              paper_bgcolor: "rgba(0,0,0,0)",
                              annotations: [
                                {
                                  x: 0.5,
                                  y: isMobile ? 0.05 : 0.1,
                                  text: (() => {
                                    const score = getLatestYearData(computedData)?.weightedRideScore || 0
                                    return getScoreCategory("ride", score)
                                  })(),
                                  font: {
                                    size: isMobile ? 8 : 14,
                                    color: (() => {
                                      const score = getLatestYearData(computedData)?.weightedRideScore || 0
                                      const category = getScoreCategory("ride", score)
                                      return getCategoryColor(category)
                                    })(),
                                  },
                                  showarrow: false,
                                  xref: "paper",
                                  yref: "paper",
                                  xanchor: "center",
                                  yanchor: "top",
                                },
                              ],
                              ...(isMobile ? {
                                gauge: {
                                  axis: {
                                    tickfont: { size: 6 },
                                    ticklen: 3,
                                  },
                                },
                                number: {
                                  font: { size: 12 },
                                },
                              } : {}),
                            }}
                            config={{ displayModeBar: false, responsive: true }}
                            style={{ width: "100%", height: "100%" }}
                          />
                        </div>
                      ) : (
                        <div className="h-[120px] mt-2 flex items-center justify-center">
                          <p className="text-gray-500">Loading...</p>
                        </div>
                      )}
                    </div>
                  </div>
                  {/* Pavement type toggle moved below gauges */}
                  <div className="flex items-center justify-between gap-2 md:gap-3 mb-1 md:mb-4 flex-wrap">
                    <p className="text-[10px] md:text-xs text-gray-500 order-1 hidden md:block">Viewing <span className="font-medium">{showCRCP ? "CRCP" : "JCP"}</span> distress metrics below.</p>
                    <div className="flex items-center gap-1 md:gap-2 order-2" aria-label="Select pavement type">
                      <button
                        onClick={() => setShowCRCP(true)}
                        aria-pressed={showCRCP}
                        className={`px-2 md:px-4 py-1 md:py-2 text-[10px] md:text-sm font-medium rounded-md transition-colors ${showCRCP ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"}`}
                      >CRCP</button>
                      <button
                        onClick={() => setShowCRCP(false)}
                        aria-pressed={!showCRCP}
                        className={`px-2 md:px-4 py-1 md:py-2 text-[10px] md:text-sm font-medium rounded-md transition-colors ${!showCRCP ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"}`}
                      >JCP</button>
                    </div>
                  </div>
                  {/* Add distress metrics summary based on selected pavement type */}
                  <div className={`grid grid-cols-2 ${showCRCP ? 'md:grid-cols-4' : 'md:grid-cols-5'} gap-0.5 md:gap-4 mb-1 md:mb-4`}>
                    {showCRCP ? (
                      <>
                        <div className="bg-gray-50 p-0.5 md:p-3 rounded min-w-0">
                          <div className="text-[9px] md:text-sm text-gray-500 leading-tight">ACP Patches</div>
                          <div className="text-xs md:text-xl font-bold mt-0.5 md:mt-1">
                            {computedData.length ? (
                              (() => {
                                const latest = getLatestYearData(computedData)
                                return latest ? (latest.CrcpAsphaltPatchesPerMile != null ? latest.CrcpAsphaltPatchesPerMile.toFixed(2) : "N/A") : "N/A"
                              })()
                            ) : (
                              <div className="h-4 md:h-6 flex items-center justify-center">
                                <p className="text-[8px] md:text-xs text-gray-500">Loading...</p>
                              </div>
                            )}{" "}
                            {computedData.length ? (
                              <>
                                <span className="hidden md:inline">/miles</span>
                                <span className="md:hidden">/mi</span>
                              </>
                            ) : ""}
                          </div>
                          <div className="text-[8px] md:text-xs text-gray-500 mt-0.5 hidden md:block">
                            {computedData.length ? getLatestYearData(computedData)?.effYear : ""}
                          </div>
                        </div>
                        <div className="bg-gray-50 p-0.5 md:p-3 rounded min-w-0">
                          <div className="text-[9px] md:text-sm text-gray-500 leading-tight">PCC Patches</div>
                          <div className="text-xs md:text-xl font-bold mt-0.5 md:mt-1">
                            {computedData.length ? (
                              (() => {
                                const latest = getLatestYearData(computedData)
                                return latest ? (latest.CrcpConcretePatchesPerMile != null ? latest.CrcpConcretePatchesPerMile.toFixed(2) : "N/A") : "N/A"
                              })()
                            ) : (
                              <div className="h-4 md:h-6 flex items-center justify-center">
                                <p className="text-[8px] md:text-xs text-gray-500">Loading...</p>
                              </div>
                            )}{" "}
                            {computedData.length ? (
                              <>
                                <span className="hidden md:inline">/miles</span>
                                <span className="md:hidden">/mi</span>
                              </>
                            ) : ""}
                          </div>
                          <div className="text-[8px] md:text-xs text-gray-500 mt-0.5 hidden md:block">
                            {computedData.length ? getLatestYearData(computedData)?.effYear : ""}
                          </div>
                        </div>
                        <div className="bg-gray-50 p-0.5 md:p-3 rounded min-w-0">
                          <div className="text-[9px] md:text-sm text-gray-500 leading-tight">Spalled Cracks</div>
                          <div className="text-xs md:text-xl font-bold mt-0.5 md:mt-1">
                            {computedData.length ? (
                              (() => {
                                const latest = getLatestYearData(computedData)
                                return latest ? (latest.CrcpSpalledCracksPerMile != null ? latest.CrcpSpalledCracksPerMile.toFixed(2) : "N/A") : "N/A"
                              })()
                            ) : (
                              <div className="h-4 md:h-6 flex items-center justify-center">
                                <p className="text-[8px] md:text-xs text-gray-500">Loading...</p>
                              </div>
                            )}{" "}
                            {computedData.length ? (
                              <>
                                <span className="hidden md:inline">/miles</span>
                                <span className="md:hidden">/mi</span>
                              </>
                            ) : ""}
                          </div>
                          <div className="text-[8px] md:text-xs text-gray-500 mt-0.5 hidden md:block">
                            {computedData.length ? getLatestYearData(computedData)?.effYear : ""}
                          </div>
                        </div>
                        <div className="bg-gray-50 p-0.5 md:p-3 rounded min-w-0">
                          <div className="text-[9px] md:text-sm text-gray-500 leading-tight">Punchouts</div>
                          <div className="text-xs md:text-xl font-bold mt-0.5 md:mt-1">
                            {computedData.length ? (
                              (() => {
                                const latest = getLatestYearData(computedData)
                                return latest ? (latest.CrcpPunchoutsPerMile != null ? latest.CrcpPunchoutsPerMile.toFixed(2) : "N/A") : "N/A"
                              })()
                            ) : (
                              <div className="h-4 md:h-6 flex items-center justify-center">
                                <p className="text-[8px] md:text-xs text-gray-500">Loading...</p>
                              </div>
                            )}{" "}
                            {computedData.length ? (
                              <>
                                <span className="hidden md:inline">/miles</span>
                                <span className="md:hidden">/mi</span>
                              </>
                            ) : ""}
                          </div>
                          <div className="text-[8px] md:text-xs text-gray-500 mt-0.5 hidden md:block">
                            {computedData.length ? getLatestYearData(computedData)?.effYear : ""}
                          </div>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="bg-gray-50 p-0.5 md:p-3 rounded min-w-0">
                          <div className="text-[9px] md:text-sm text-gray-500 leading-tight">Failed Joints</div>
                          <div className="text-xs md:text-xl font-bold mt-0.5 md:mt-1">
                            {computedData.length ? (
                              (() => {
                                const latest = getLatestYearData(computedData)
                                return latest ? (latest.JcpFailedJointsPerMile != null ? latest.JcpFailedJointsPerMile.toFixed(2) : "N/A") : "N/A"
                              })()
                            ) : (
                              <div className="h-4 md:h-6 flex items-center justify-center">
                                <p className="text-[8px] md:text-xs text-gray-500">Loading...</p>
                              </div>
                            )}{" "}
                            {computedData.length ? (
                              <>
                                <span className="hidden md:inline">/miles</span>
                                <span className="md:hidden">/mi</span>
                              </>
                            ) : ""}
                          </div>
                          <div className="text-[8px] md:text-xs text-gray-500 mt-0.5 hidden md:block">
                            {computedData.length ? getLatestYearData(computedData)?.effYear : ""}
                          </div>
                        </div>
                        <div className="bg-gray-50 p-0.5 md:p-3 rounded min-w-0">
                          <div className="text-[9px] md:text-sm text-gray-500 leading-tight">Failures</div>
                          <div className="text-xs md:text-xl font-bold mt-0.5 md:mt-1">
                            {computedData.length ? (
                              (() => {
                                const latest = getLatestYearData(computedData)
                                return latest ? (latest.JcpFailuresPerMile != null ? latest.JcpFailuresPerMile.toFixed(2) : "N/A") : "N/A"
                              })()
                            ) : (
                              <div className="h-4 md:h-6 flex items-center justify-center">
                                <p className="text-[8px] md:text-xs text-gray-500">Loading...</p>
                              </div>
                            )}{" "}
                            {computedData.length ? (
                              <>
                                <span className="hidden md:inline">/miles</span>
                                <span className="md:hidden">/mi</span>
                              </>
                            ) : ""}
                          </div>
                          <div className="text-[8px] md:text-xs text-gray-500 mt-0.5 hidden md:block">
                            {computedData.length ? getLatestYearData(computedData)?.effYear : ""}
                          </div>
                        </div>
                        <div className="bg-gray-50 p-0.5 md:p-3 rounded min-w-0">
                          <div className="text-[9px] md:text-sm text-gray-500 leading-tight">Longitudinal Cracks</div>
                          <div className="text-xs md:text-xl font-bold mt-0.5 md:mt-1">
                            {computedData.length ? (
                              (() => {
                                const latest = getLatestYearData(computedData)
                                return latest ? (latest.JcpLongitudinalCracksPerMile != null ? latest.JcpLongitudinalCracksPerMile.toFixed(2) : "N/A") : "N/A"
                              })()
                            ) : (
                              <div className="h-4 md:h-6 flex items-center justify-center">
                                <p className="text-[8px] md:text-xs text-gray-500">Loading...</p>
                              </div>
                            )}{" "}
                            {computedData.length ? (
                              <>
                                <span className="hidden md:inline">/miles</span>
                                <span className="md:hidden">/mi</span>
                              </>
                            ) : ""}
                          </div>
                          <div className="text-[8px] md:text-xs text-gray-500 mt-0.5 hidden md:block">
                            {computedData.length ? getLatestYearData(computedData)?.effYear : ""}
                          </div>
                        </div>
                        <div className="bg-gray-50 p-0.5 md:p-3 rounded min-w-0">
                          <div className="text-[9px] md:text-sm text-gray-500 leading-tight">PCC Patches</div>
                          <div className="text-xs md:text-xl font-bold mt-0.5 md:mt-1">
                            {computedData.length ? (
                              (() => {
                                const latest = getLatestYearData(computedData)
                                return latest ? (latest.JcpConcretePatchesPerMile != null ? latest.JcpConcretePatchesPerMile.toFixed(2) : "N/A") : "N/A"
                              })()
                            ) : (
                              <div className="h-4 md:h-6 flex items-center justify-center">
                                <p className="text-[8px] md:text-xs text-gray-500">Loading...</p>
                              </div>
                            )}{" "}
                            {computedData.length ? (
                              <>
                                <span className="hidden md:inline">/miles</span>
                                <span className="md:hidden">/mi</span>
                              </>
                            ) : ""}
                          </div>
                          <div className="text-[8px] md:text-xs text-gray-500 mt-0.5 hidden md:block">
                            {computedData.length ? getLatestYearData(computedData)?.effYear : ""}
                          </div>
                        </div>
                        <div className="bg-gray-50 p-0.5 md:p-3 rounded min-w-0">
                          <div className="text-[9px] md:text-sm text-gray-500 leading-tight">Shattered Slabs</div>
                          <div className="text-xs md:text-xl font-bold mt-0.5 md:mt-1">
                            {computedData.length ? (
                              (() => {
                                const latest = getLatestYearData(computedData)
                                return latest ? (latest.JcpShatteredSlabsPerMile != null ? latest.JcpShatteredSlabsPerMile.toFixed(2) : "N/A") : "N/A"
                              })()
                            ) : (
                              <div className="h-4 md:h-6 flex items-center justify-center">
                                <p className="text-[8px] md:text-xs text-gray-500">Loading...</p>
                              </div>
                            )}{" "}
                            {computedData.length ? (
                              <>
                                <span className="hidden md:inline">/miles</span>
                                <span className="md:hidden">/mi</span>
                              </>
                            ) : ""}
                          </div>
                          <div className="text-[8px] md:text-xs text-gray-500 mt-0.5 hidden md:block">
                            {computedData.length ? getLatestYearData(computedData)?.effYear : ""}
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Charts Container */}
                <div className="flex flex-col gap-2 md:gap-4 w-full max-w-7xl">
                  {/* Line Chart Card */}
                  <div className="bg-white border rounded-lg p-0.5 md:p-4 shadow-sm">
                    <h2 className="text-sm md:text-lg font-semibold text-gray-700 mb-2 md:mb-6">Evaluation Scores</h2>
                    <p className="mt-1 md:mt-3 text-xs text-gray-600 hidden md:block">All scores are weighted by segment length.</p>
                    {/* Added bg-white container with padding and border */}
                    <div className="w-full h-[280px] md:h-[550px] bg-white p-1 md:p-4 rounded-lg border border-gray-100">
                      {Plot && computedData.length > 0 ? (
                        <Plot
                          data={[
                            {
                              x: computedData.map((d) => d!.effYear),
                              y: computedData.map((d) => d!.weightedConditionScore ?? 0),
                              type: "scatter",
                              mode: "lines+markers",
                              name: "Condition Score",
                              line: { color: "green" },
                            },
                            {
                              x: computedData.map((d) => d!.effYear),
                              y: computedData.map((d) => d!.weightedDistressScore ?? 0),
                              type: "scatter",
                              mode: "lines+markers",
                              name: "Distress Score",
                              line: { color: "blue" },
                            },
                            {
                              x: computedData.map((d) => d!.effYear),
                              y: computedData.map((d) => d!.weightedRideScore ?? 0),
                              type: "scatter",
                              mode: "lines+markers",
                              name: "Ride Score",
                              line: { color: "red" },
                              yaxis: "y2",
                            },
                          ]}
                          layout={{
                            ...baseChartLayout,
                            xaxis: {
                              title: "Year",
                              type: "category",
                              autorange: true,
                              tickangle: -45, // Rotate labels 45 degrees to the left
                              tickfont: {
                                size: 11, // Slightly smaller font to prevent overlap
                              },
                            },
                            yaxis: {
                              title: "Distress & Condition Score",
                              range: [0, 101],
                              autorange: false, // Set to false to enforce the range
                              rangemode: "tozero",
                            },
                            yaxis2: {
                              title: "Ride Score",
                              overlaying: "y",
                              side: "right",
                              range: [0, 5], // Min and max values
                              autorange: false,
                              rangemode: "tozero",
                              tickmode: "linear", // Use linear tick mode for custom step size
                              tick0: 0, // Start ticks at 0
                              dtick: 0.5, // Step size of 0.5 between each tick
                              showgrid: true, // Optional: Hide grid lines for cleaner look
                            },
                            legend: {
                              orientation: "h" as const,
                              y: 1.2,
                              x: 0.5,
                              xanchor: "center" as const,
                              yanchor: "bottom" as const,
                              bgcolor: "rgba(255,255,255,0.8)",
                              bordercolor: "lightgray",
                              borderwidth: 1,
                              traceorder: "normal" as const,
                              itemclick: "toggle" as const,
                            },
                            // Update background colors
                            paper_bgcolor: "white",
                            plot_bgcolor: "rgba(249, 250, 251, 0.5)", // Very light gray
                            // Update margins
                            margin: {
                              r: 60,
                              t: 110, // Increased to accommodate legend
                              b: 70,
                              l: 70,
                            },
                          }}
                          config={{
                            responsive: true,
                            displayModeBar: true,
                          }}
                          style={{
                            width: "100%",
                            height: "100%",
                            minHeight: "450px",
                          }}
                        />
                      ) : (
                        <div className="flex items-center justify-center h-[450px]">
                          <p className="text-gray-500">Loading evaluation scores...</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Distress Chart Card */}
                  <div className="bg-white border rounded-lg p-0.5 md:p-4 shadow-sm">
                    <div className="flex flex-col gap-4 mb-6">
                      <div className="flex justify-between items-end">
                        <h2 className="text-sm md:text-lg font-semibold text-gray-700">Distresses Over Time</h2>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setShowCRCP(true)}
                            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${showCRCP ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                              }`}
                          >
                            CRCP
                          </button>
                          <button
                            onClick={() => setShowCRCP(false)}
                            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${!showCRCP ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                              }`}
                          >
                            JCP
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Info text moved below buttons */}
                    <div className="flex items-center justify-center text-sm text-gray-500 mb-6">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="h-4 w-4 mr-1"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                        />
                      </svg>
                      <span>Switch between CRCP and JCP distress data using the toggle buttons above</span>
                    </div>

                    {/* Updated chart container with padding and background */}
                    <div className="w-full h-[280px] md:h-[500px] bg-white p-1 md:p-4 rounded-lg border border-gray-100">
                      {Plot && computedData.length > 0 ? (
                        <Plot
                          data={
                            showCRCP
                              ? [
                                { x: computedData.map(d => d!.effYear), y: computedData.map(d => d!.CrcpAsphaltPatchesPerMile), type: "bar", name: "ACP Patches", marker: { color: "green" } },
                                { x: computedData.map(d => d!.effYear), y: computedData.map(d => d!.CrcpConcretePatchesPerMile), type: "bar", name: "PCC Patches", marker: { color: "blue" } },
                                { x: computedData.map(d => d!.effYear), y: computedData.map(d => d!.CrcpSpalledCracksPerMile), type: "bar", name: "Spalled Cracks", marker: { color: "orange" } },
                                { x: computedData.map(d => d!.effYear), y: computedData.map(d => d!.CrcpPunchoutsPerMile), type: "bar", name: "Punchouts", marker: { color: "red" } },
                              ]
                              : [
                                { x: computedData.map(d => d!.effYear), y: computedData.map(d => d!.JcpFailedJointsPerMile), type: "bar", name: "Failed Joints", marker: { color: "green" } },
                                { x: computedData.map(d => d!.effYear), y: computedData.map(d => d!.JcpFailuresPerMile), type: "bar", name: "Failures", marker: { color: "blue" } },
                                { x: computedData.map(d => d!.effYear), y: computedData.map(d => d!.JcpLongitudinalCracksPerMile), type: "bar", name: "Longitudinal Cracks", marker: { color: "orange" } },
                                { x: computedData.map(d => d!.effYear), y: computedData.map(d => d!.JcpConcretePatchesPerMile), type: "bar", name: "PCC Patches", marker: { color: "red" } },
                                { x: computedData.map(d => d!.effYear), y: computedData.map(d => d!.JcpShatteredSlabsPerMile), type: "bar", name: "Shattered Slabs", marker: { color: "gray" } },
                              ]
                          }
                          layout={{
                            ...baseChartLayout,
                            xaxis: {
                              title: "Year",
                              type: "category",
                              autorange: true,
                              tickangle: -45,
                              tickfont: { size: 11 },
                            },
                            yaxis: {
                              title: `${showCRCP ? "CRCP" : "JCP"} Distresses per Centerline Mile`,
                              range: (() => {
                                // Get all distress values
                                const allValues = showCRCP
                                  ? [
                                    ...computedData.map(d => Number(d!.CrcpAsphaltPatchesPerMile) || 0),
                                    ...computedData.map(d => Number(d!.CrcpConcretePatchesPerMile) || 0),
                                    ...computedData.map(d => Number(d!.CrcpSpalledCracksPerMile) || 0),
                                    ...computedData.map(d => Number(d!.CrcpPunchoutsPerMile) || 0)
                                  ]
                                  : [
                                    ...computedData.map(d => Number(d!.JcpFailedJointsPerMile) || 0),
                                    ...computedData.map(d => Number(d!.JcpFailuresPerMile) || 0),
                                    ...computedData.map(d => Number(d!.JcpLongitudinalCracksPerMile) || 0),
                                    ...computedData.map(d => Number(d!.JcpConcretePatchesPerMile) || 0),
                                    ...computedData.map(d => Number(d!.JcpShatteredSlabsPerMile) || 0)
                                  ];

                                // Find the maximum value
                                const maxValue = Math.max(...allValues);

                                // if max ≤ 10, use 10; otherwise max + 2
                                const yaxisMax = maxValue <= 10 ? 10 : maxValue + 2;

                                return [0, yaxisMax];
                              })(),
                              autorange: false,
                            },
                            barmode: "group",
                            legend: {
                              orientation: "h" as const,
                              y: 1.2,
                              x: 0.5,
                              xanchor: "center" as const,
                              yanchor: "bottom" as const,
                              bgcolor: "rgba(255,255,255,0.8)",
                              bordercolor: "lightgray",
                              borderwidth: 1,
                              traceorder: "normal" as const,
                              // Enable legend click to toggle traces
                              itemclick: "toggle" as const,
                              itemdoubleclick: "toggleothers" as const,
                              groupclick: "toggleitem" as const,
                            },

                            margin: {
                              r: 60,
                              t: 110,
                              b: 70,
                              l: 70,
                            },
                            // Update background colors
                            paper_bgcolor: "white",
                            plot_bgcolor: "rgba(249, 250, 251, 0.5)",
                          }}
                          config={{
                            responsive: true,
                            displayModeBar: true,
                          }}
                          style={{
                            width: "100%",
                            height: "100%",
                            minHeight: "450px",
                          }}
                        />
                      ) : (
                        <div className="flex items-center justify-center h-[450px]">
                          <p className="text-gray-500">Loading distress data...</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Render the MapExplorerModal when showMapModal is true */}
          {showMapModal && selectedHighway && pmisLayer && (
            <MapExplorerModal
              open={showMapModal}
              onClose={closeMapModal}
              title={`PMIS Explorer — ${selectedHighway.label}`}
              preset="sections"
              overlayLayers={[
                {
                  layer: pmisLayer,
                  name: "PMIS Condition Scores",
                  visible: true,
                  popupEnabled: true,
                  legendColor: "green",
                  legendShape: "line" as const,
                },
              ]}
              highlightByExtent={{
                targetLayerId: 'pmis-geojson',
                where: (() => {
                  const rawHwy = String(selectedHighway.label || '').toUpperCase().trim()
                  const formats = new Set<string>([rawHwy])

                  // Parse highway components
                  let prefix = ''
                  let number = ''
                  let suffix = ''
                  let i = 0

                  // Extract prefix (letters)
                  while (i < rawHwy.length && !/\d/.test(rawHwy[i]) && rawHwy[i] !== ' ' && rawHwy[i] !== '-') {
                    prefix += rawHwy[i++]
                  }
                  // Skip separators
                  while (i < rawHwy.length && (rawHwy[i] === ' ' || rawHwy[i] === '-')) i++
                  // Extract number
                  while (i < rawHwy.length && /\d/.test(rawHwy[i])) {
                    number += rawHwy[i++]
                  }
                  // Skip separators
                  while (i < rawHwy.length && (rawHwy[i] === ' ' || rawHwy[i] === '-')) i++
                  // Extract suffix
                  suffix = rawHwy.substring(i).trim()

                  // Generate prefix variations
                  const prefixes = [prefix]
                  if (prefix === 'IH') prefixes.push('I')
                  else if (prefix === 'I') prefixes.push('IH')

                  // Generate suffix variations with direction mappings
                  const suffixes = ['']
                  if (suffix) {
                    suffixes.push(suffix)
                    const dirMap: Record<string, string[]> = {
                      'L': ['LG', 'LN', 'LOOP'],
                      'E': ['EA', 'EB', 'EAST'],
                      'W': ['WA', 'WB', 'WEST'],
                      'N': ['NA', 'NB', 'NORTH'],
                      'S': ['SA', 'SB', 'SOUTH'],
                      'R': ['RG', 'RT', 'RA'],
                      'X': ['XG', 'XA', 'XB'],
                    }
                    if (suffix.length === 1 && suffix in dirMap) {
                      dirMap[suffix].forEach(s => suffixes.push(s))
                    }
                  }

                  // Generate all combinations
                  for (const p of prefixes) {
                    for (const s of suffixes) {
                      if (s) {
                        formats.add(`${p}${number}-${s}`)
                        formats.add(`${p}${number} ${s}`)
                        formats.add(`${p}${number}${s}`)
                      } else {
                        formats.add(`${p}${number}`)
                      }
                    }
                  }

                  const whereHighway = '(' + Array.from(formats).map(f => `TX_SIGNED_HIGHWAY_RDBD_ID = '${f}'`).join(' OR ') + ')'
                  const normCounty = String(selectedCounty?.label || '').replace(/^\s*\d+\s*[-–—]\s*/, '').toUpperCase().trim()
                  const whereCounty = normCounty ? `UPPER(COUNTY) LIKE '%${normCounty}%'` : ''

                  // Build reference marker filters
                  const whereBeginRM = selectedBeginRM.length > 0
                    ? `(${selectedBeginRM.map(rm => `TX_BEG_REF_MARKER_NBR = '${rm.label}'`).join(' OR ')})`
                    : ''
                  const whereEndRM = selectedEndRM.length > 0
                    ? `(${selectedEndRM.map(rm => `TX_END_REF_MARKER_NBR = '${rm.label}'`).join(' OR ')})`
                    : ''
                  const whereBeginDisp = selectedBeginRMDisplace.length > 0
                    ? `(${selectedBeginRMDisplace.map(d => `TX_BEG_REF_MRKR_DISP = '${d.label}'`).join(' OR ')})`
                    : ''
                  const whereEndDisp = selectedEndRMDisplace.length > 0
                    ? `(${selectedEndRMDisplace.map(d => `TX_END_REF_MARKER_DISP = '${d.label}'`).join(' OR ')})`
                    : ''

                  return [whereHighway, whereCounty, whereBeginRM, whereEndRM, whereBeginDisp, whereEndDisp].filter(Boolean).join(' AND ')
                })(),
                widths: { outline: 6, glow: 4, main: 5 },
              }}
              onMapLoaded={handleMapLoaded}
            />
          )}
        </div>
      </section>
    </div>

  )
}

export default PMIS
