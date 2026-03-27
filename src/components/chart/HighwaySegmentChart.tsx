"use client"

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import * as d3 from "d3"
import { ZoomIn, ZoomOut, Maximize2, Move, MousePointer2, Camera } from "lucide-react"

// ---------- small utils ----------
const cleanAndRound = (value: any): number => {
  if (value === null || typeof value === "undefined") return 0.0
  const cleaned = String(value).replace(/[^0-9.]/g, "")
  if (cleaned === "") return 0.0
  const num = parseFloat(cleaned)
  if (isNaN(num)) return 0.0
  return Number(num.toFixed(3))
}
const round2 = (v: number | string) => Number(Number(v).toFixed(2))

const getContrastColor = (hexOrRgb: string): string => {
  let r = 0, g = 0, b = 0
  if (hexOrRgb.startsWith("#")) {
    const hex = hexOrRgb.replace("#", "")
    if (hex.length === 3) {
      r = parseInt(hex[0] + hex[0], 16)
      g = parseInt(hex[1] + hex[1], 16)
      b = parseInt(hex[2] + hex[2], 16)
    } else if (hex.length === 6) {
      r = parseInt(hex.substring(0, 2), 16)
      g = parseInt(hex.substring(2, 4), 16)
      b = parseInt(hex.substring(4, 6), 16)
    }
  } else if (hexOrRgb.startsWith("rgb")) {
    const rgb = hexOrRgb.match(/\d+/g)
    if (rgb && rgb.length >= 3) {
      r = parseInt(rgb[0])
      g = parseInt(rgb[1])
      b = parseInt(rgb[2])
    }
  }
  const yiq = ((r * 299) + (g * 587) + (b * 114)) / 1000
  return (yiq >= 128) ? "#000000" : "#ffffff"
}

// ---------- globals ----------
const GLOBAL_AADT_MAX = 371120
const GLOBAL_COST_MAX = 543313

const GAP_COLLAPSE_THRESHOLD = 100 // miles — collapse these completely
const GAP_SPACER_PCT = 10 // final spacer width (% of width)

// animation clamp
const MIN_ANIM_MS = 300
const MAX_ANIM_MS = 1000

// ---------- types ----------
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

export interface SelectedScore {
  value: string
  label: string
}

interface HighwaySegmentChartProps {
  data: PMISFeature[]
  selectedHighway: string
  selectedScore: SelectedScore
}

type Seg = { begin: number; end: number; score: number; year: number; original: PMISFeature }
type Gap = { start: number; end: number; size: number }
type Interval = { start: number; end: number }

// ---------- palettes ----------
const getDiscreteCategory = (metric: string, value: number): number => {
  const max = metric === "TX_AADT_CURRENT" ? GLOBAL_AADT_MAX : GLOBAL_COST_MAX
  const thresholds = [
    max * 0.125,
    max * 0.25,
    max * 0.375,
    max * 0.5,
    max * 0.625,
    max * 0.75,
    max * 0.875,
    max,
  ]
  for (let i = 0; i < thresholds.length; i++) if (value <= thresholds[i]) return i
  return thresholds.length - 1
}

const getDiscreteColor = (index: number, metric: string): string => {
  const aadt = [
    "rgb(140,190,220)",
    "rgb(107,174,214)",
    "rgb(66,146,198)",
    "rgb(33,113,181)",
    "rgb(8,81,156)",
    "rgb(8,69,148)",
    "rgb(8,48,107)",
    "rgb(5,24,82)",
  ]
  const cost = [
    "rgb(230,220,240)",
    "rgb(218,218,235)",
    "rgb(188,189,220)",
    "rgb(158,154,200)",
    "rgb(128,125,186)",
    "rgb(106,81,163)",
    "rgb(74,20,134)",
    "rgb(45,0,75)",
  ]
  return metric === "TX_AADT_CURRENT" ? aadt[index] || "#ccc" : cost[index] || "#ccc"
}

const getCategory = (metric: string, score: number): string => {
  switch (metric) {
    case "TX_DISTRESS_SCORE":
      if (score >= 90) return "Very Good"
      if (score >= 80) return "Good"
      if (score >= 70) return "Fair"
      if (score >= 60) return "Poor"
      if (score < 1) return "Invalid"
      return "Very Poor"
    case "TX_RIDE_SCORE":
      if (score >= 4.0) return "Very Good"
      if (score >= 3.0) return "Good"
      if (score >= 2.0) return "Fair"
      if (score >= 1.0) return "Poor"
      if (score < 0.1) return "Invalid"
      return "Very Poor"
    case "TX_CONDITION_SCORE":
      if (score >= 90) return "Very Good"
      if (score >= 70) return "Good"
      if (score >= 50) return "Fair"
      if (score >= 35) return "Poor"
      if (score < 1) return "Invalid"
      return "Very Poor"
    default:
      return "Very Good"
  }
}

const getCategoryColor = (category: string): string => {
  switch (category) {
    case "Very Poor":
      return "rgb(239,68,68)"
    case "Poor":
      return "rgb(249,115,22)"
    case "Fair":
      return "rgb(234,179,8)"
    case "Good":
      return "rgb(34,197,94)"
    case "Very Good":
      return "rgb(21,128,61)"
    case "Invalid":
      return "rgb(200,200,200)"
    default:
      return "rgb(75,85,99)"
  }
}

const formatAADT = (v: number) => new Intl.NumberFormat("en-US").format(v)

// ---------- geometry helpers ----------
function getAbsBegin(f: PMISFeature): number {
  if (f.properties.ABS_BEGIN != null) return Number(f.properties.ABS_BEGIN)
  const bm = cleanAndRound(f.properties.TX_BEG_REF_MARKER_NBR)
  const bd = cleanAndRound(f.properties.TX_BEG_REF_MRKR_DISP)
  return bm + bd
}

function getAbsEnd(f: PMISFeature): number {
  if (f.properties.ABS_END != null) return Number(f.properties.ABS_END)
  const len = cleanAndRound(f.properties.TX_LENGTH)
  return getAbsBegin(f) + len
}

// ---------- component ----------
const HighwaySegmentChart: React.FC<HighwaySegmentChartProps> = ({
  data,
  selectedHighway,
  selectedScore,
}) => {
  const [collapsed, setCollapsed] = useState(true)
  const svgRef = useRef<SVGSVGElement | null>(null)
  const tooltipRef = useRef<HTMLDivElement | null>(null)
  // firstRenderRef removed - using DOM state detection instead
  const prevCollapsedRef = useRef(collapsed) // Track previous collapsed state
  const prevHighwayRef = useRef(selectedHighway) // Track previous highway to trigger slide-down on change

  // Zoom/Pan state - separate X and Y transforms
  const [zoomTransform, setZoomTransform] = useState<{ kx: number; ky: number; x: number; y: number }>({ kx: 1, ky: 1, x: 0, y: 0 })
  const [activeMode, setActiveMode] = useState<'zoom' | 'pan' | null>('zoom') // Default to box select mode
  const [boxSelection, setBoxSelection] = useState<{ startX: number; startY: number; endX: number; endY: number } | null>(null)
  const [isSelecting, setIsSelecting] = useState(false) // Track if actively selecting
  const [isPanning, setIsPanning] = useState(false)
  const [isToolbarHovered, setIsToolbarHovered] = useState(false)
  const [zoomLimitError, setZoomLimitError] = useState<string | null>(null)
  const chartIdRef = useRef(`chart-${Math.random().toString(36).substr(2, 9)}`)
  const zoomAnimationRef = useRef<number | null>(null)
  const zoomLimitTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  // Chart dimensions (constants for zoom calculations)
  const chartWidth = 900
  const chartMargin = { top: 8, right: 50, bottom: 60, left: 60 }
  const chartInnerWidth = chartWidth - chartMargin.left - chartMargin.right

  // Reset zoom when highway or score changes
  useEffect(() => {
    setZoomTransform({ kx: 1, ky: 1, x: 0, y: 0 })
    setActiveMode('zoom') // Set box select (zoom) as default
    setBoxSelection(null)
    setZoomLimitError(null)
  }, [selectedHighway, selectedScore.value])

  // Show zoom limit error temporarily
  const showZoomLimitError = useCallback((message: string) => {
    if (zoomLimitTimeoutRef.current) {
      clearTimeout(zoomLimitTimeoutRef.current)
    }
    setZoomLimitError(message)
    zoomLimitTimeoutRef.current = setTimeout(() => {
      setZoomLimitError(null)
    }, 2500)
  }, [])

  // Animated zoom transition helper - supports both X and Y
  const animateZoomTo = useCallback((target: { kx: number; ky: number; x: number; y: number }, duration = 300) => {
    if (zoomAnimationRef.current) {
      cancelAnimationFrame(zoomAnimationRef.current)
    }

    const startTime = performance.now()
    const start = { ...zoomTransform }

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime
      const progress = Math.min(elapsed / duration, 1)
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3)

      setZoomTransform({
        kx: start.kx + (target.kx - start.kx) * eased,
        ky: start.ky + (target.ky - start.ky) * eased,
        x: start.x + (target.x - start.x) * eased,
        y: start.y + (target.y - start.y) * eased,
      })

      if (progress < 1) {
        zoomAnimationRef.current = requestAnimationFrame(animate)
      } else {
        zoomAnimationRef.current = null
      }
    }

    zoomAnimationRef.current = requestAnimationFrame(animate)
  }, [zoomTransform])

  // Zoom handlers with animation - zoom both axes uniformly
  const handleZoomIn = useCallback(() => {
    const newK = Math.min(10, Math.max(zoomTransform.kx, zoomTransform.ky) * 1.5)
    const centerX = chartInnerWidth / 2
    const newX = centerX - (centerX - zoomTransform.x) * (newK / zoomTransform.kx)
    const maxX = 0
    const minX = chartInnerWidth - chartInnerWidth * newK
    // For Y, we need innerHeight which we'll get from years length
    animateZoomTo({
      kx: newK,
      ky: newK,
      x: Math.min(maxX, Math.max(minX, newX)),
      y: zoomTransform.y * (newK / zoomTransform.ky)
    })
  }, [chartInnerWidth, zoomTransform, animateZoomTo])

  const handleZoomOut = useCallback(() => {
    const currentK = Math.max(zoomTransform.kx, zoomTransform.ky)
    const newK = Math.max(1, currentK / 1.5)
    if (newK === 1) {
      animateZoomTo({ kx: 1, ky: 1, x: 0, y: 0 })
      return
    }
    const centerX = chartInnerWidth / 2
    const newX = centerX - (centerX - zoomTransform.x) * (newK / zoomTransform.kx)
    const maxX = 0
    const minX = chartInnerWidth - chartInnerWidth * newK
    animateZoomTo({
      kx: newK,
      ky: newK,
      x: Math.min(maxX, Math.max(minX, newX)),
      y: zoomTransform.y * (newK / zoomTransform.ky)
    })
  }, [chartInnerWidth, zoomTransform, animateZoomTo])

  const handleAutoscale = useCallback(() => {
    animateZoomTo({ kx: 1, ky: 1, x: 0, y: 0 })
  }, [animateZoomTo])

  const handleDownloadPNG = useCallback(() => {
    if (!svgRef.current) return

    const svg = svgRef.current
    const svgData = new XMLSerializer().serializeToString(svg)
    const bbox = svg.getBoundingClientRect()
    const scale = 2 // Retina

    const canvas = document.createElement('canvas')
    canvas.width = bbox.width * scale
    canvas.height = bbox.height * scale
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.scale(scale, scale)

    const img = new Image()
    const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(svgBlob)

    img.onload = () => {
      ctx.drawImage(img, 0, 0, bbox.width, bbox.height)
      URL.revokeObjectURL(url)

      const link = document.createElement('a')
      link.download = `highway-${selectedHighway.replace(/\s+/g, '-')}-${Date.now()}.png`
      link.href = canvas.toDataURL('image/png')
      link.click()
    }

    img.src = url
  }, [selectedHighway])

  // Filter once per highway
  const highwayData = useMemo(
    () =>
      data.filter(
        (f) => f.properties.TX_SIGNED_HIGHWAY_RDBD_ID === selectedHighway,
      ),
    [data, selectedHighway],
  )

  // Build segments/extents
  const { allSegs, minBegin, maxEnd, years, minYear, maxYear } = useMemo(() => {
    const segs: Seg[] = []

    for (const f of highwayData) {
      if (f.properties?.IS_GAP_BRIDGE) continue

      const begin = getAbsBegin(f)
      const end = getAbsEnd(f)
      const score = Number(f.properties[selectedScore.value])
      const year = Number(f.properties.EFF_YEAR) || 0

      if (!isFinite(begin) || !isFinite(end) || end <= begin) continue
      if (!isFinite(score)) continue
      if (year <= 0) continue

      segs.push({ begin, end, score, year, original: f })
    }

    let minB = Infinity
    let maxE = -Infinity
    for (const s of segs) {
      if (s.begin < minB) minB = s.begin
      if (s.end > maxE) maxE = s.end
    }

    const uniqueYears = Array.from(new Set(segs.map((s) => s.year))).filter(
      (y) => y > 0,
    )
    let ys: number[] = []
    if (uniqueYears.length > 0) {
      const minY = Math.min(...uniqueYears)
      const maxY = Math.max(...uniqueYears)
      for (let y = maxY; y >= minY; y--) {
        ys.push(y)
      }
    }

    return {
      allSegs: segs,
      minBegin: minB,
      maxEnd: maxE,
      years: ys,
      minYear: ys.length ? ys[0] : 0,
      maxYear: ys.length ? ys[ys.length - 1] : 0,
    }
  }, [highwayData, selectedScore.value])

  const hasExtent =
    isFinite(minBegin) && isFinite(maxEnd) && maxEnd > minBegin && years.length > 0

  // Compute year edge positions for box selection snapping (top/bottom of each row)
  const yearEdgePositions = useMemo(() => {
    if (!hasExtent || years.length === 0) return []
    const rowHeight = 19
    const minInnerHeight = 84
    const innerHeight = Math.max(minInnerHeight, years.length * rowHeight)

    // Replicate yScale logic from D3 effect
    const yScale = d3.scalePoint<number>()
      .domain(years)
      .range([0, innerHeight])
      .padding(0.7)

    const approxSpacing = years.length > 1 ? innerHeight / (years.length - 1) : innerHeight
    const lineWidth = Math.max(7, Math.min(26, approxSpacing * 0.7))
    const halfLine = lineWidth / 2

    // Create edges: top of first year, then bottom of each year (which is top of next)
    const edges: number[] = []

    // Add top edge (above first year)
    const firstY = yScale(years[0]) ?? 0
    edges.push(firstY - halfLine + chartMargin.top)

    // Add bottom edge of each year
    for (const year of years) {
      const centerY = yScale(year) ?? 0
      edges.push(centerY + halfLine + chartMargin.top)
    }

    return edges
  }, [hasExtent, years, chartMargin.top])

  // Helper to snap Y to nearest year edge (top or bottom of row)
  // Both svgY and yearEdgePositions are in viewBox coordinates, so no scaling needed
  const snapYToYear = useCallback((svgY: number): number => {
    if (yearEdgePositions.length === 0) return svgY

    // Find nearest edge position (both are in viewBox coordinates)
    let nearestY = yearEdgePositions[0]
    let minDist = Math.abs(svgY - yearEdgePositions[0])

    for (const edgeY of yearEdgePositions) {
      const dist = Math.abs(svgY - edgeY)
      if (dist < minDist) {
        minDist = dist
        nearestY = edgeY
      }
    }

    return nearestY
  }, [yearEdgePositions])

  // Box selection handlers
  // Convert screen click to DATA coordinates (accounting for current zoom transform)
  const screenToDataCoords = useCallback((svgX: number, svgY: number) => {
    // svgX, svgY are in viewBox coordinates
    // The zoom transform is: translate(tx, ty) scale(kx, ky)
    // Visual position = margin + (dataPos * k + t)
    // So: dataPos = (visualPos - margin - t) / k
    const dataX = (svgX - chartMargin.left - zoomTransform.x) / zoomTransform.kx
    const dataY = (svgY - chartMargin.top - zoomTransform.y) / zoomTransform.ky
    return { dataX, dataY }
  }, [chartMargin.left, chartMargin.top, zoomTransform])

  // Convert data coordinates back to visual/SVG coordinates (for overlay display)
  const dataToScreenCoords = useCallback((dataX: number, dataY: number) => {
    const svgX = chartMargin.left + dataX * zoomTransform.kx + zoomTransform.x
    const svgY = chartMargin.top + dataY * zoomTransform.ky + zoomTransform.y
    return { svgX, svgY }
  }, [chartMargin.left, chartMargin.top, zoomTransform])

  const handleMouseDown = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    if (activeMode !== 'zoom') return
    const svg = svgRef.current
    if (!svg) return

    // Prevent text selection
    e.preventDefault()

    const rect = svg.getBoundingClientRect()
    // Use uniform scale based on width (SVG maintains aspect ratio)
    const scale = chartWidth / rect.width
    const svgX = (e.clientX - rect.left) * scale
    const svgY = (e.clientY - rect.top) * scale

    // Only allow selection within chart area
    if (svgX < chartMargin.left || svgX > chartWidth - chartMargin.right) return
    if (svgY < chartMargin.top) return

    // Convert to data coordinates (accounting for current zoom)
    const { dataX, dataY } = screenToDataCoords(svgX, svgY)

    // Snap Y to nearest year edge (in data coords)
    // yearEdgePositions are in viewBox coords, need to convert to data coords first
    const rowHeight = 19
    const minInnerHeight = 84
    const innerHeight = Math.max(minInnerHeight, years.length * rowHeight)

    // Find nearest Y edge in data coordinates
    let snappedDataY = dataY
    if (yearEdgePositions.length > 0) {
      // Convert edge positions to data coordinates
      const dataEdges = yearEdgePositions.map(y => y - chartMargin.top)
      let minDist = Math.abs(dataY - dataEdges[0])
      snappedDataY = dataEdges[0]
      for (const edgeY of dataEdges) {
        const dist = Math.abs(dataY - edgeY)
        if (dist < minDist) {
          minDist = dist
          snappedDataY = edgeY
        }
      }
    }

    setIsSelecting(true)
    // Store DATA coordinates in boxSelection (not visual coordinates)
    setBoxSelection({ startX: dataX, startY: snappedDataY, endX: dataX, endY: snappedDataY })
  }, [activeMode, chartMargin.left, chartMargin.right, chartMargin.top, screenToDataCoords, yearEdgePositions, years.length])

  const handleMouseMove = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    if (activeMode !== 'zoom' || !boxSelection || !isSelecting) return
    const svg = svgRef.current
    if (!svg) return

    // Prevent text selection
    e.preventDefault()

    const rect = svg.getBoundingClientRect()
    // Use uniform scale based on width (SVG maintains aspect ratio)
    const scale = chartWidth / rect.width
    const svgX = (e.clientX - rect.left) * scale
    const svgY = (e.clientY - rect.top) * scale

    // Convert to data coordinates (accounting for current zoom)
    const { dataX, dataY } = screenToDataCoords(svgX, svgY)

    // Snap Y to nearest year edge (in data coords)
    let snappedDataY = dataY
    if (yearEdgePositions.length > 0) {
      const dataEdges = yearEdgePositions.map(y => y - chartMargin.top)
      let minDist = Math.abs(dataY - dataEdges[0])
      snappedDataY = dataEdges[0]
      for (const edgeY of dataEdges) {
        const dist = Math.abs(dataY - edgeY)
        if (dist < minDist) {
          minDist = dist
          snappedDataY = edgeY
        }
      }
    }

    setBoxSelection(prev => prev ? { ...prev, endX: dataX, endY: snappedDataY } : null)
  }, [activeMode, boxSelection, isSelecting, screenToDataCoords, yearEdgePositions, chartMargin.top])

  const handleMouseUp = useCallback(() => {
    if (activeMode !== 'zoom' || !boxSelection) {
      setBoxSelection(null)
      setIsSelecting(false)
      return
    }

    // boxSelection now contains DATA coordinates (not visual coords)
    const { startX, endX, startY, endY } = boxSelection
    const x1 = Math.min(startX, endX)
    const x2 = Math.max(startX, endX)
    const y1 = Math.min(startY, endY)
    const y2 = Math.max(startY, endY)

    // Minimum selection size in DATA coordinates
    // 10px minimum at current zoom = 10/k in data space
    const minSizeX = 10 / zoomTransform.kx
    const minSizeY = 10 / zoomTransform.ky
    if (Math.abs(x2 - x1) < minSizeX || Math.abs(y2 - y1) < minSizeY) {
      setBoxSelection(null)
      setIsSelecting(false)
      return
    }

    // Calculate inner height dynamically
    const rowHeight = 19
    const minInnerHeight = 84
    const innerHeight = Math.max(minInnerHeight, years.length * rowHeight)

    // Calculate the visible range in actual units (miles for X, years for Y)
    const selectionWidth = x2 - x1
    const selectionHeight = y2 - y1

    // Convert pixel selection to mile range
    const visibleMileRange = (selectionWidth / chartInnerWidth) * (maxEnd - minBegin)

    // Convert pixel selection to approximate year count
    const visibleYearCount = (selectionHeight / innerHeight) * years.length

    // Minimum limits: 1 mile for X range, 1 year for Y range
    const MIN_MILE_RANGE = 1
    const MIN_YEAR_COUNT = 1

    if (visibleMileRange < MIN_MILE_RANGE) {
      showZoomLimitError(`Cannot zoom closer than ${MIN_MILE_RANGE} mile range`)
      setBoxSelection(null)
      setIsSelecting(false)
      return
    }

    if (visibleYearCount < MIN_YEAR_COUNT) {
      showZoomLimitError(`Cannot zoom closer than ${MIN_YEAR_COUNT} year`)
      setBoxSelection(null)
      setIsSelecting(false)
      return
    }

    // Calculate new zoom transforms for both axes
    const newKx = Math.min(10, chartInnerWidth / selectionWidth)
    const newKy = Math.min(10, innerHeight / selectionHeight)

    // New positions to show the selected region
    const newX = -x1 * newKx
    const newY = -y1 * newKy

    // Clamp to valid bounds
    const maxX = 0
    const minX = chartInnerWidth - chartInnerWidth * newKx
    const maxY = 0
    const minY = innerHeight - innerHeight * newKy

    // Set zoom directly (no animation for box selection)
    setZoomTransform({
      kx: newKx,
      ky: newKy,
      x: Math.min(maxX, Math.max(minX, newX)),
      y: Math.min(maxY, Math.max(minY, newY))
    })
    setBoxSelection(null)
    setIsSelecting(false)
  }, [activeMode, boxSelection, chartInnerWidth, years.length, zoomTransform.kx, zoomTransform.ky, maxEnd, minBegin, showZoomLimitError])

  const handleMouseLeave = useCallback(() => {
    setBoxSelection(null)
    setIsSelecting(false)
    setIsPanning(false)
  }, [])

  // Union intervals + single big gap detection
  const bigGap: Gap | null = useMemo(() => {
    if (!hasExtent || !allSegs.length) return null

    const intervals = allSegs
      .map((s) => ({ start: s.begin, end: s.end }))
      .sort((a, b) => a.start - b.start)

    const union: Interval[] = []
    const EPS = 1e-6
    for (const iv of intervals) {
      if (!union.length) {
        union.push({ ...iv })
      } else {
        const last = union[union.length - 1]
        if (iv.start <= last.end + EPS) {
          last.end = Math.max(last.end, iv.end)
        } else {
          union.push({ ...iv })
        }
      }
    }

    let detectedBigGap: Gap | null = null
    for (let i = 0; i < union.length - 1; i++) {
      const size = union[i + 1].start - union[i].end
      if (size >= GAP_COLLAPSE_THRESHOLD) {
        detectedBigGap = {
          start: union[i].end,
          end: union[i + 1].start,
          size,
        }
        break
      }
    }
    return detectedBigGap
  }, [allSegs, hasExtent])

  // Base x tick positions in mile units
  const baseTicksMiles = useMemo(() => {
    const out: number[] = []
    if (!hasExtent) return out

    const span = maxEnd - minBegin
    const raw = span / 10
    const pow10 = Math.pow(10, Math.floor(Math.log10(Math.max(1e-9, raw))))
    const n = raw / pow10
    const snap = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10
    const step = snap * pow10

    const base = Math.ceil(minBegin / step) * step
    for (let t = base; t <= maxEnd + 1e-9; t += step) out.push(Number(t.toFixed(6)))

    if (out[0] !== minBegin) out.unshift(minBegin)
    if (out[out.length - 1] !== maxEnd) out.push(maxEnd)

    return out
  }, [hasExtent, minBegin, maxEnd])

  // Dynamic x tick positions based on zoom level
  const zoomedTicksMiles = useMemo(() => {
    if (!hasExtent) return []

    // Calculate visible range in miles based on zoom transform
    // The visible data range: from -zoomTransform.x/kx to (chartInnerWidth - zoomTransform.x)/kx in pixel coords
    // Then convert pixel coords back to mile coords
    const totalMileRange = maxEnd - minBegin
    const visiblePixelStart = -zoomTransform.x / zoomTransform.kx
    const visiblePixelEnd = (chartInnerWidth - zoomTransform.x) / zoomTransform.kx

    // Convert pixel positions to mile values
    const visibleMileStart = minBegin + (visiblePixelStart / chartInnerWidth) * totalMileRange
    const visibleMileEnd = minBegin + (visiblePixelEnd / chartInnerWidth) * totalMileRange

    // Clamp to actual data range
    const clampedStart = Math.max(minBegin, visibleMileStart)
    const clampedEnd = Math.min(maxEnd, visibleMileEnd)
    const visibleSpan = clampedEnd - clampedStart

    // Determine step size based on visible range
    // More ticks when zoomed in closer - increased thresholds for visibility
    let step: number
    if (visibleSpan <= 10) {
      step = 1 // Show every 1 mile
    } else if (visibleSpan <= 50) {
      step = 5 // Show every 5 miles
    } else if (visibleSpan <= 100) {
      step = 10 // Show every 10 miles
    } else if (visibleSpan <= 250) {
      step = 25 // Show every 25 miles
    } else if (visibleSpan <= 500) {
      step = 50 // Show every 50 miles
    } else if (visibleSpan <= 1000) {
      step = 100 // Show every 100 miles
    } else {
      // For larger ranges, use dynamic step calculation
      const raw = visibleSpan / 10
      const pow10 = Math.pow(10, Math.floor(Math.log10(Math.max(1e-9, raw))))
      const n = raw / pow10
      const snap = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10
      step = snap * pow10
    }

    const out: number[] = []
    const base = Math.ceil(clampedStart / step) * step
    for (let t = base; t <= clampedEnd + 1e-9; t += step) {
      out.push(Number(t.toFixed(6)))
    }

    // Don't add edge labels when zoomed in - just show the regular step ticks
    return out
  }, [hasExtent, minBegin, maxEnd, zoomTransform.x, zoomTransform.kx, chartInnerWidth])

  // Visible years based on zoom level
  const visibleYears = useMemo(() => {
    if (!hasExtent || years.length === 0) return years

    const rowHeight = 19
    const minInnerHeight = 84
    const innerHeight = Math.max(minInnerHeight, years.length * rowHeight)

    // Calculate visible Y range in data coords
    const visibleYStart = -zoomTransform.y / zoomTransform.ky
    const visibleYEnd = (innerHeight - zoomTransform.y) / zoomTransform.ky

    // Create yScale to get year positions
    const yScale = d3.scalePoint<number>()
      .domain(years)
      .range([0, innerHeight])
      .padding(0.7)

    // Filter years that are within visible range
    return years.filter(year => {
      const yPos = yScale(year) ?? 0
      return yPos >= visibleYStart - 20 && yPos <= visibleYEnd + 20 // Add some margin
    })
  }, [hasExtent, years, zoomTransform.y, zoomTransform.ky])

  // ---------- D3 rendering ----------
  useEffect(() => {
    if (!svgRef.current || !hasExtent) return

    const svg = d3.select(svgRef.current)
    const tooltipEl = tooltipRef.current
    const container = svgRef.current.parentElement as HTMLElement | null

    // Detect first render by checking if chart root exists
    // If it exists, we are updating. If not, we are mounting.
    // Check if highway changed (treat as "opening new chart")
    const hasHighwayChanged = prevHighwayRef.current !== selectedHighway
    if (hasHighwayChanged) {
      svg.selectAll("*").remove()
    }

    let rootG = svg.select<SVGGElement>(".chart-root")
    const isMounting = rootG.empty()
    // Check if highway changed (treat as "opening new chart")
    const useSlideDown = isMounting

    // Detect if only collapsed state changed (for x-only animation)
    const wasCollapsed = prevCollapsedRef.current
    // We can rely on wasCollapsed !== collapsed because we delay the ref update
    const isCollapseToggle = !isMounting && (wasCollapsed !== collapsed)

    // IMPORTANT: Do NOT clear SVG content. We rely on D3's enter/update/exit.
    // Clearing destroys DOM nodes and breaks transitions.

    // compute animation durations (clamped 300–1000 ms)
    const complexity = allSegs.length || 1
    const baseDuration = 120 * Math.log2(Math.max(2, complexity)) // grows with segments
    const duration = Math.max(
      MIN_ANIM_MS,
      Math.min(MAX_ANIM_MS, baseDuration),
    )
    const fastDuration = Math.max(
      200,
      Math.min(duration * 0.6, MAX_ANIM_MS * 0.8),
    )

    const width = 900
    const margin = { top: 8, right: 50, bottom: 60, left: 60 }

    // Dynamic inner height based on number of years
    const rowHeight = 19 // desired px per year row
    const minInnerHeight = 84
    const innerHeight = Math.max(
      minInnerHeight,
      years.length * rowHeight,
    )
    const height = innerHeight + margin.top + margin.bottom

    const innerWidth = width - margin.left - margin.right

    svg.attr("viewBox", `0 0 ${width} ${height}`)

    // Add clip path for zoom
    const clipId = chartIdRef.current
    let defs = svg.select<SVGDefsElement>("defs")
    if (defs.empty()) {
      defs = svg.append("defs")
    }
    let clipPath = defs.select<SVGClipPathElement>(`#${clipId}`)
    if (clipPath.empty()) {
      clipPath = defs.append("clipPath").attr("id", clipId)
      clipPath.append("rect")
    }
    clipPath.select("rect")
      .attr("x", 0)
      .attr("y", 0)
      .attr("width", innerWidth)
      .attr("height", innerHeight)

    // rootG selection moved up
    if (rootG.empty()) {
      rootG = svg.append("g").attr("class", "chart-root")
    }
    rootG.attr("transform", `translate(${margin.left},${margin.top})`)

    // Create zoomable content group
    let zoomG = rootG.select<SVGGElement>(".zoom-content")
    if (zoomG.empty()) {
      zoomG = rootG.append("g").attr("class", "zoom-content")
      zoomG.attr("clip-path", `url(#${clipId})`)
    }

    // Apply zoom transform
    let zoomTransformG = zoomG.select<SVGGElement>(".zoom-transform")
    if (zoomTransformG.empty()) {
      zoomTransformG = zoomG.append("g").attr("class", "zoom-transform")
    }
    zoomTransformG.attr("transform", `translate(${zoomTransform.x}, ${zoomTransform.y}) scale(${zoomTransform.kx}, ${zoomTransform.ky})`)

    // Mapping from mile to fraction [0,1]
    const mapUncollapsedFrac = (x: number) =>
      (x - minBegin) / (maxEnd - minBegin)

    const mapCollapsedFrac = (x: number): number => {
      if (!bigGap) return mapUncollapsedFrac(x)

      const S = GAP_SPACER_PCT / 100
      const removed = bigGap.size
      const baseVisibleMiles = maxEnd - minBegin - removed
      const drawable = 1 - S

      let cut = 0
      if (x > bigGap.end) cut = removed
      else if (x > bigGap.start) cut = x - bigGap.start

      const miles = (x - minBegin) - cut
      const noSpacer =
        (miles / Math.max(1e-9, baseVisibleMiles)) * drawable
      const offset = x >= bigGap.end ? S : 0
      return noSpacer + offset
    }

    const xFrac = (x: number) =>
      collapsed && bigGap ? mapCollapsedFrac(x) : mapUncollapsedFrac(x)
    const xPixel = (x: number) => xFrac(x) * innerWidth

    // Use full innerHeight for years so chart fills vertically
    const yScale = d3
      .scalePoint<number>()
      .domain(years)
      .range([0, innerHeight])
      .padding(0.7)

    const approxSpacing =
      years.length > 1 ? innerHeight / (years.length - 1) : innerHeight

    const lineWidth = Math.max(
      7,
      Math.min(26, approxSpacing * 0.7),
    )

    type DrawSeg = {
      id: string
      begin: number
      end: number
      year: number
      y: number
      color: string
      tooltipHtml: string
    }

    const drawSegs: DrawSeg[] = allSegs
      .slice()
      .sort((a, b) => (a.year === b.year ? a.begin - b.begin : a.year - b.year))
      .map((s, segIndex) => {
        const y = yScale(s.year) ?? 0
        let color: string
        let tooltipHtml: string

        // Overlap detection
        // strict overlap: (A.start < B.end) and (A.end > B.start)
        // We only care if it overlaps with ANOTHER segment in the same year
        const isOverlapping = allSegs.some(
          (other) =>
            other !== s &&
            other.year === s.year &&
            s.begin < other.end &&
            s.end > other.begin
        )

        const f = s.original
        const yr = s.year
        const score = s.score

        // Note: Using the interface property TX_END_REF_MARKER_DISP.
        const commonInfo = `TX_BEG_REF_MARKER_NBR: ${f.properties.TX_BEG_REF_MARKER_NBR}<br>TX_BEG_REF_MRKR_DISP: ${f.properties.TX_BEG_REF_MRKR_DISP}<br>TX_END_REF_MARKER_NBR: ${f.properties.TX_END_REF_MARKER_NBR}<br>TX_END_REF_MARKER_DISP: ${f.properties.TX_END_REF_MARKER_DISP}${isOverlapping ? "<br><b>Overlapping segment</b>" : ""}`

        // Use pre-computed color/category if available from the view
        const precomputedColorMap: Record<string, string | undefined> = {
          TX_CONDITION_SCORE: f.properties.CONDITION_COLOR,
          TX_DISTRESS_SCORE: f.properties.DISTRESS_COLOR,
          TX_RIDE_SCORE: f.properties.RIDE_COLOR,
          TX_AADT_CURRENT: f.properties.AADT_COLOR,
          TX_MAINTENANCE_COST_AMT: f.properties.COST_COLOR,
        }
        const precomputedCategoryMap: Record<string, string | undefined> = {
          TX_CONDITION_SCORE: f.properties.CONDITION_CATEGORY,
          TX_DISTRESS_SCORE: f.properties.DISTRESS_CATEGORY,
          TX_RIDE_SCORE: f.properties.RIDE_CATEGORY,
        }
        const preColor = precomputedColorMap[selectedScore.value]
        const preCat = precomputedCategoryMap[selectedScore.value]

        if (selectedScore.value === "TX_AADT_CURRENT") {
          const idx = f.properties.AADT_BUCKET != null ? Number(f.properties.AADT_BUCKET) - 1 : getDiscreteCategory(selectedScore.value, s.score)
          color = preColor || getDiscreteColor(idx, selectedScore.value)
          tooltipHtml = `Year: ${yr}<br>${selectedScore.label}: ${formatAADT(
            score,
          )}<br>Category: ${idx + 1
            }<br>${commonInfo}`
        } else if (selectedScore.value === "TX_MAINTENANCE_COST_AMT") {
          const idx = f.properties.COST_BUCKET != null ? Number(f.properties.COST_BUCKET) - 1 : getDiscreteCategory(selectedScore.value, s.score)
          color = preColor || getDiscreteColor(idx, selectedScore.value)
          tooltipHtml = `Year: ${yr}<br>${selectedScore.label}: ${score
            }<br>Category: ${idx}<br>${commonInfo}`
        } else {
          const category = preCat || getCategory(selectedScore.value, s.score)
          color = preColor || getCategoryColor(category)
          tooltipHtml = `Year: ${yr}<br>${selectedScore.label}: ${score
            }<br>Category: ${category}<br>${commonInfo}`
        }

        return {
          id: `${segIndex}-${s.year}-${s.begin}-${s.end}`, // Added index for uniqueness
          begin: s.begin,
          end: s.end,
          year: s.year,
          y,
          color,
          tooltipHtml,
        }
      })

    // ---- Y grid ---- (inside zoom transform group)
    let gridYG = zoomTransformG.select<SVGGElement>(".y-grid")
    if (gridYG.empty()) {
      gridYG = zoomTransformG.append("g").attr("class", "y-grid")
    }

    const yGridSel = gridYG
      .selectAll<SVGLineElement, number>("line.y-grid-line")
      .data(years, (d: any) => d)

    const yGridEnter = yGridSel
      .enter()
      .append("line")
      .attr("class", "y-grid-line")
      .attr("x1", 0)
      .attr("x2", innerWidth)
      .attr("y1", (d) => (useSlideDown ? 0 : (yScale(d) ?? 0)))
      .attr("y2", (d) => (useSlideDown ? 0 : (yScale(d) ?? 0)))
      .attr("stroke", "rgba(0,0,0,0.3)")
      .attr("stroke-width", 1)

    const yGridMerged = yGridEnter.merge(yGridSel as any)

    if (useSlideDown) {
      // First render: animate y-grid lines from top
      yGridMerged
        .attr("y1", 0)
        .attr("y2", 0)
        .attr("x1", 0)
        .attr("x2", innerWidth)
        .transition()
        .duration(duration)
        .ease(d3.easeCubicInOut)
        .attrTween("y1", (d: number) => {
          const endY = yScale(d) ?? 0
          return (t: number) => String(t * endY)
        })
        .attrTween("y2", (d: number) => {
          const endY = yScale(d) ?? 0
          return (t: number) => String(t * endY)
        })
    } else {
      yGridMerged
        .attr("x1", 0)
        .attr("x2", innerWidth)
        .attr("y1", (d: any) => yScale(d) ?? 0)
        .attr("y2", (d: any) => yScale(d) ?? 0)
    }

    yGridSel.exit().remove()

    // ---- X grid ---- (inside zoom transform group)
    let gridXG = zoomTransformG.select<SVGGElement>(".x-grid")
    if (gridXG.empty()) {
      gridXG = zoomTransformG.append("g").attr("class", "x-grid")
    }

    const xGridMiles =
      bigGap && collapsed ? [bigGap.start, bigGap.end] : baseTicksMiles

    const xGridData = xGridMiles.map((mile) => ({
      mile,
      x: xPixel(mile),
    }))

    const xGridSel = gridXG
      .selectAll<SVGLineElement, { mile: number; x: number }>("line.x-grid-line")
      .data(xGridData, (d: any) => d.mile)

    xGridSel
      .enter()
      .append("line")
      .attr("class", "x-grid-line")
      .attr("x1", (d) => d.x)
      .attr("x2", (d) => d.x)
      .attr("y1", 0)
      .attr("y2", innerHeight)
      .attr("stroke", "rgba(0,0,0,0.3)")
      .attr("stroke-width", 1)
      .style("opacity", collapsed && bigGap ? 1 : 0)

    xGridSel
      .transition()
      .duration(duration)
      .ease(d3.easeCubicInOut)
      .attr("x1", (d) => d.x)
      .attr("x2", (d) => d.x)
      .attr("y1", 0)
      .attr("y2", innerHeight)
      .style("opacity", 1)

    xGridSel
      .exit()
      .transition()
      .duration(fastDuration)
      .style("opacity", 0)
      .remove()

    // ---- segments ---- (inside zoom transform group)
    let segG = zoomTransformG.select<SVGGElement>(".segments")
    if (segG.empty()) {
      segG = zoomTransformG.append("g").attr("class", "segments")
    }
    // Disable pointer events on segments during box selection to prevent tooltips
    segG.style("pointer-events", isSelecting || activeMode === 'zoom' ? "none" : "auto")

    const segSel = segG
      .selectAll<SVGLineElement, DrawSeg>("line.segment")
      .data(drawSegs, (d: any) => d.id)

    segSel
      .exit()
      .transition()
      .duration(fastDuration)
      .style("opacity", 0)
      .remove()

    const segEnter = segSel
      .enter()
      .append("line")
      .attr("class", "segment")
      .attr("x1", (d) => xPixel(d.begin))
      .attr("x2", (d) => xPixel(d.end))
      .attr("y1", (d) => (useSlideDown ? 0 : d.y))
      .attr("y2", (d) => (useSlideDown ? 0 : d.y))
      .attr("stroke", (d) => d.color)
      .attr("stroke-width", lineWidth)
      .attr("stroke-linecap", "butt")

    const segMerged = segEnter.merge(segSel as any)

    // Animation behavior depends on render type:
    if (useSlideDown) {
      // First render: slide down from y=0
      // Use attrTween to explicitly animate from 0 to final y position
      segMerged
        .attr("x1", (d: DrawSeg) => xPixel(d.begin))
        .attr("x2", (d: DrawSeg) => xPixel(d.end))
        .attr("y1", 0)
        .attr("y2", 0)
        .attr("stroke-width", lineWidth)
        .transition()
        .duration(duration)
        .ease(d3.easeCubicInOut)
        .attrTween("y1", (d: DrawSeg) => {
          const endY = d.y
          return (t: number) => String(t * endY)
        })
        .attrTween("y2", (d: DrawSeg) => {
          const endY = d.y
          return (t: number) => String(t * endY)
        })
    } else if (isCollapseToggle) {
      // Collapse/expand toggle: animate x positions smoothly
      segMerged
        .transition()
        .duration(duration)
        .ease(d3.easeCubicInOut)
        .attr("x1", (d: DrawSeg) => xPixel(d.begin))
        .attr("x2", (d: DrawSeg) => xPixel(d.end))
        .attr("y1", (d: DrawSeg) => d.y)
        .attr("y2", (d: DrawSeg) => d.y)
    } else {
      // Other updates: just set positions directly
      segMerged
        .attr("x1", (d: DrawSeg) => xPixel(d.begin))
        .attr("x2", (d: DrawSeg) => xPixel(d.end))
        .attr("y1", (d: DrawSeg) => d.y)
        .attr("y2", (d: DrawSeg) => d.y)
        .attr("stroke-width", lineWidth)
    }



    // Update the previous collapsed state for next time
    // Delay the update to avoid React Strict Mode double-invocation issues
    // where the second pass sees the updated ref and cancels the animation.
    setTimeout(() => {
      prevCollapsedRef.current = collapsed
      prevHighwayRef.current = selectedHighway
    }, 0)

    // Custom Plotly-like tooltips
    if (tooltipEl && container) {
      const showTooltip = (event: any, d: DrawSeg) => {
        const cx = event.clientX
        const cy = event.clientY
        const tooltipWidth = 200 // approximate tooltip width
        const tooltipHeight = 100 // approximate tooltip height
        const offset = 12
        const viewportWidth = window.innerWidth
        const viewportHeight = window.innerHeight

        // Determine horizontal position - flip if too close to edge
        let left: number
        if (cx < tooltipWidth + offset) {
          // Too close to left edge - show on right of cursor
          left = cx + offset
        } else if (cx > viewportWidth - tooltipWidth - offset) {
          // Too close to right edge - show on left of cursor
          left = cx - tooltipWidth - offset
        } else {
          // Default: show on right of cursor
          left = cx + offset
        }

        // Determine vertical position - flip if too close to bottom
        let top: number
        if (cy > viewportHeight - tooltipHeight - offset) {
          // Too close to bottom - show above cursor
          top = cy - tooltipHeight - offset
        } else {
          // Default: show below cursor
          top = cy + offset
        }

        tooltipEl.style.left = `${left}px`
        tooltipEl.style.top = `${top}px`
        tooltipEl.innerHTML = d.tooltipHtml

        // Dynamic styles
        tooltipEl.style.backgroundColor = d.color
        tooltipEl.style.color = getContrastColor(d.color)
        tooltipEl.style.border = "1px solid rgba(0,0,0,0.1)"
        tooltipEl.style.borderRadius = "6px"
        tooltipEl.style.padding = "8px"
        tooltipEl.style.boxShadow = "0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)"

        tooltipEl.classList.remove("hidden")
      }

      const hideTooltip = () => {
        tooltipEl.classList.add("hidden")
      }

      segMerged
        .on("mousemove", (event: any, d: DrawSeg) => showTooltip(event, d))
        .on("mouseout", () => hideTooltip())
    }

    // ---- X axis ----
    let xAxisG = rootG.select<SVGGElement>(".x-axis")
    if (xAxisG.empty()) {
      xAxisG = rootG
        .append("g")
        .attr("class", "x-axis")
        .attr("transform", `translate(0,${innerHeight})`)
    } else {
      xAxisG.attr("transform", `translate(0,${innerHeight})`)
    }

    let xAxisDomain = xAxisG.select<SVGLineElement>(".axis-line")
    if (xAxisDomain.empty()) {
      xAxisDomain = xAxisG
        .append("line")
        .attr("class", "axis-line")
        .attr("y1", 0)
        .attr("y2", 0)
        .attr("stroke", "#444")
        .attr("stroke-width", 1)
    }
    xAxisDomain.attr("x1", 0).attr("x2", innerWidth)

    // Use zoomed ticks when zoomed in, otherwise use base ticks
    // When collapsed with big gap, show gap markers
    const isZoomedIn = zoomTransform.kx > 1.01
    const tickMiles =
      bigGap && collapsed ? [bigGap.start, bigGap.end] : (isZoomedIn ? zoomedTicksMiles : baseTicksMiles)

    // Calculate tick positions accounting for zoom transform
    // The x-axis is outside the zoom group, so we need to apply the transform to get visual positions
    const tickData = tickMiles.map((mile) => {
      // First get the unzoomed pixel position
      const unzoomedX = xPixel(mile)
      // Then apply zoom transform to get visual position
      const visualX = unzoomedX * zoomTransform.kx + zoomTransform.x
      return {
        mile,
        x: visualX,
        visible: visualX >= -20 && visualX <= innerWidth + 20 // Only show ticks in visible area
      }
    }).filter(d => d.visible)

    const tickSel = xAxisG
      .selectAll<SVGGElement, { mile: number; x: number }>("g.tick")
      .data(tickData, (d: any) => d.mile)

    const tickEnter = tickSel
      .enter()
      .append("g")
      .attr("class", "tick")
      .attr("transform", (d) => `translate(${d.x},0)`)
      .style("opacity", collapsed && bigGap ? 1 : 0)

    tickEnter
      .append("line")
      .attr("y1", 0)
      .attr("y2", 6)
      .attr("stroke", "#444")

    tickEnter
      .append("text")
      .attr("y", 24)
      .attr("text-anchor", "middle")
      .attr("font-size", 20)
      .attr("fill", "#2a3f5f")
      .attr("transform", "rotate(-15)")
      .text((d) => String(round2(d.mile)))

    tickSel
      .merge(tickEnter as any)
      .transition()
      .duration(duration)
      .ease(d3.easeCubicInOut)
      .attr("transform", (d) => `translate(${d.x},0)`)
      .style("opacity", 1)

    tickSel
      .exit()
      .transition()
      .duration(fastDuration)
      .style("opacity", 0)
      .remove()

    // X axis title just below ticks
    let xLabel = rootG.select<SVGTextElement>(".x-label")
    if (xLabel.empty()) {
      xLabel = rootG
        .append("text")
        .attr("class", "x-label")
        .attr("text-anchor", "middle")
        .attr("font-size", 22)
        .attr("fill", "#2a3f5f")
        .attr("x", innerWidth / 2)
        .attr("y", innerHeight + 48)
        .text("Reference Marker")
    } else {
      xLabel
        .attr("font-size", 22)
        .attr("x", innerWidth / 2)
        .attr("y", innerHeight + 48)
        .text("Reference Marker")
    }

    // ---- Y axis ----
    let yAxisG = rootG.select<SVGGElement>(".y-axis")
    if (yAxisG.empty()) {
      yAxisG = rootG.append("g").attr("class", "y-axis")
    }

    let yAxisDomain = yAxisG.select<SVGLineElement>(".axis-line")
    if (yAxisDomain.empty()) {
      yAxisDomain = yAxisG
        .append("line")
        .attr("class", "axis-line")
        .attr("stroke", "#444")
        .attr("stroke-width", 1)
    }

    yAxisDomain.attr("x1", 0).attr("x2", 0).attr("y1", 0).attr("y2", innerHeight)

    // Calculate Y tick data with visual positions (accounting for zoom)
    const isYZoomedIn = zoomTransform.ky > 1.01
    const yTickData = (isYZoomedIn ? visibleYears : years).map(year => {
      const unzoomedY = yScale(year) ?? 0
      // Apply zoom transform to get visual position
      const visualY = unzoomedY * zoomTransform.ky + zoomTransform.y
      return {
        year,
        visualY,
        visible: visualY >= -20 && visualY <= innerHeight + 20
      }
    }).filter(d => d.visible)

    const yTickSel = yAxisG
      .selectAll<SVGGElement, { year: number; visualY: number }>("g.y-tick")
      .data(yTickData, (d: any) => d.year)

    const yTickEnter = yTickSel.enter().append("g").attr("class", "y-tick")

    yTickEnter
      .append("line")
      .attr("x1", -6)
      .attr("x2", 0)
      .attr("y1", 0)
      .attr("y2", 0)
      .attr("stroke", "#444")

    yTickEnter
      .append("text")
      .attr("x", -10)
      .attr("text-anchor", "end")
      .attr("font-size", 22)
      .attr("fill", "#2a3f5f")
      .attr("dominant-baseline", "middle")
      .text((d) => String(d.year))

    const yTicksMerged = yTickSel.merge(yTickEnter as any)

    if (useSlideDown) {
      // First render: animate from top using attrTween to sync with segments
      yTicksMerged
        .attr("transform", "translate(0,0)")
        .transition()
        .duration(duration)
        .ease(d3.easeCubicInOut)
        .attrTween("transform", (d: { year: number; visualY: number }) => {
          const endY = d.visualY
          return (t: number) => `translate(0,${t * endY})`
        })
    } else {
      // Update positions with zoom transform applied
      yTicksMerged.attr("transform", (d: { year: number; visualY: number }) => `translate(0,${d.visualY})`)
    }

    yTickSel.exit().remove()

    // ---- Big gap markers (full height) ---- (inside zoom transform group)
    let gapG = zoomTransformG.select<SVGGElement>(".gap-markers")
    if (gapG.empty()) {
      gapG = zoomTransformG.append("g").attr("class", "gap-markers")
    }

    const gapLinesSel = gapG
      .selectAll<SVGLineElement, number>("line.gap-marker")
      .data(bigGap ? [bigGap.start, bigGap.end] : [], (d: any) => d)

    gapLinesSel.exit().remove()

    const gapEnter = gapLinesSel
      .enter()
      .append("line")
      .attr("class", "gap-marker")
      .attr("x1", (d) => xPixel(d))
      .attr("x2", (d) => xPixel(d))
      .attr("y1", () => (useSlideDown ? 0 : 0))
      .attr("y2", () => (useSlideDown ? 0 : innerHeight))
      .attr("stroke", "#dc2626")
      .attr("stroke-width", 2)
      .attr("stroke-dasharray", "4,4")

    const gapMerged = gapEnter.merge(gapLinesSel as any)

    if (useSlideDown) {
      // First render: animate gap markers from top
      gapMerged
        .attr("y1", 0)
        .attr("y2", 0)
        .attr("x1", (d: number) => xPixel(d))
        .attr("x2", (d: number) => xPixel(d))
        .transition()
        .duration(duration)
        .ease(d3.easeCubicInOut)
        .attrTween("y2", () => {
          return (t: number) => String(t * innerHeight)
        })
    } else {
      gapMerged
        .transition()
        .duration(duration)
        .ease(d3.easeCubicInOut)
        .attr("x1", (d: number) => xPixel(d))
        .attr("x2", (d: number) => xPixel(d))
        .attr("y1", 0)
        .attr("y2", innerHeight)
    }

  }, [
    allSegs,
    baseTicksMiles,
    bigGap,
    collapsed,
    hasExtent,
    maxEnd,
    maxYear,
    minBegin,
    minYear,
    selectedScore.value,
    years,
    selectedHighway, // Ensure we re-run effect on highway change
    zoomTransform, // Re-run when zoom changes
    isSelecting, // Update pointer-events during selection
    activeMode, // Update pointer-events based on mode
    zoomedTicksMiles, // Dynamic x-axis ticks when zoomed
    visibleYears, // Visible years when zoomed
  ])

  // Pan mode effect - uses D3 zoom behavior for dragging
  useEffect(() => {
    if (!svgRef.current || !hasExtent) return

    const svg = d3.select(svgRef.current)

    if (activeMode === 'pan') {
      // Calculate inner height for bounds
      const rowHeight = 19
      const minInnerHeight = 84
      const innerHeight = Math.max(minInnerHeight, years.length * rowHeight)

      // Track pan start position
      let startX = 0
      let startY = 0
      let startTransformX = zoomTransform.x
      let startTransformY = zoomTransform.y

      const handlePanStart = (event: any) => {
        setIsPanning(true)
        startX = event.sourceEvent?.clientX ?? 0
        startY = event.sourceEvent?.clientY ?? 0
        startTransformX = zoomTransform.x
        startTransformY = zoomTransform.y
      }

      const handlePan = (event: any) => {
        if (!event.sourceEvent) return
        const dx = event.sourceEvent.clientX - startX
        const dy = event.sourceEvent.clientY - startY

        // Convert screen pixels to SVG units
        const svgRect = svg.node()?.getBoundingClientRect()
        if (!svgRect) return
        const scaleToSvg = chartWidth / svgRect.width

        const newX = startTransformX + dx * scaleToSvg
        const newY = startTransformY + dy * scaleToSvg

        // Clamp to valid bounds
        const maxX = 0
        const minX = chartInnerWidth - chartInnerWidth * zoomTransform.kx
        const maxY = 0
        const minY = innerHeight - innerHeight * zoomTransform.ky

        setZoomTransform(prev => ({
          ...prev,
          x: Math.min(maxX, Math.max(minX, newX)),
          y: Math.min(maxY, Math.max(minY, newY))
        }))
      }

      const zoom = d3.zoom<SVGSVGElement, unknown>()
        .scaleExtent([1, 10])
        .on("start", handlePanStart)
        .on("zoom", handlePan)
        .on("end", () => setIsPanning(false))

      // Enable zoom behavior (pan only)
      svg.call(zoom as any)
        .on("wheel.zoom", null) // Disable wheel zoom
        .on("dblclick.zoom", null) // Disable double-click zoom

      return () => {
        svg.on(".zoom", null)
      }
    } else {
      // Disable zoom behavior when not in pan mode
      svg.on(".zoom", null)
    }
  }, [activeMode, hasExtent, zoomTransform.kx, zoomTransform.ky, zoomTransform.x, zoomTransform.y, chartInnerWidth, years.length])

  // Toolbar button component
  const ToolbarButton = ({ icon, title, active, disabled, onClick }: {
    icon: React.ReactNode
    title: string
    active?: boolean
    disabled?: boolean
    onClick: () => void
  }) => (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`w-5 h-5 flex items-center justify-center rounded transition-colors
        ${active ? 'bg-blue-100 text-blue-600 hover:bg-blue-200' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'}
        ${disabled ? 'opacity-40 cursor-not-allowed hover:bg-transparent' : ''}`}
    >
      {icon}
    </button>
  )

  return (
    <div className="w-full">
      {!hasExtent ? (
        <div className="text-sm text-gray-500">
          No segment data available for this highway / score.
        </div>
      ) : (
        <div className="relative w-full">
          {/* Plotly-style toolbar */}
          <div
            className="absolute top-0 right-0 flex items-center gap-px bg-white/90 rounded shadow-sm border border-gray-200 p-px z-10 transition-opacity duration-200"
            style={{ opacity: isToolbarHovered ? 1 : 0.4 }}
            onMouseEnter={() => setIsToolbarHovered(true)}
            onMouseLeave={() => setIsToolbarHovered(false)}
          >
            <ToolbarButton
              icon={<MousePointer2 size={14} />}
              title="Box Select Zoom"
              active={activeMode === 'zoom'}
              onClick={() => setActiveMode(activeMode === 'zoom' ? 'pan' : 'zoom')}
            />
            <ToolbarButton
              icon={<Move size={14} />}
              title="Pan"
              active={activeMode === 'pan'}
              onClick={() => setActiveMode(activeMode === 'pan' ? 'zoom' : 'pan')}
            />
            <div className="w-px h-4 bg-gray-300" />
            <ToolbarButton
              icon={<ZoomIn size={14} />}
              title="Zoom In"
              onClick={handleZoomIn}
              disabled={zoomTransform.kx >= 10 && zoomTransform.ky >= 10}
            />
            <ToolbarButton
              icon={<ZoomOut size={14} />}
              title="Zoom Out"
              onClick={handleZoomOut}
              disabled={zoomTransform.kx <= 1 && zoomTransform.ky <= 1}
            />
            <ToolbarButton
              icon={<Maximize2 size={14} />}
              title="Autoscale"
              onClick={handleAutoscale}
              disabled={zoomTransform.kx === 1 && zoomTransform.ky === 1 && zoomTransform.x === 0 && zoomTransform.y === 0}
            />
            <div className="w-px h-4 bg-gray-300" />
            <ToolbarButton
              icon={<Camera size={14} />}
              title="Download as PNG"
              onClick={handleDownloadPNG}
            />
          </div>

          {/* Zoom limit error message */}
          {zoomLimitError && (
            <div className="absolute top-8 left-1/2 -translate-x-1/2 z-20 bg-red-100 text-red-800 px-3 py-1.5 rounded-md shadow-md border border-red-200 text-sm font-medium animate-pulse">
              {zoomLimitError}
            </div>
          )}

          {/* Gap toggle row above chart, ~5–10px away */}
          {bigGap && (
            <div className="mb-1 flex justify-end mr-36">
              <button
                type="button"
                onClick={() => setCollapsed((prev) => !prev)}
                className={`rounded-md px-3 py-1 text-xs font-medium shadow border transition-colors ${collapsed
                  ? "bg-green-100 text-green-900 border-green-300 hover:bg-green-200"
                  : "bg-gray-100 text-gray-800 border-gray-300 hover:bg-gray-200"
                  }`}
              >
                {collapsed ? "Collapsed" : "Expanded"}
              </button>
            </div>
          )}

          {/* Plotly-like tooltip - fixed positioning to overlay everything */}
          <div
            ref={tooltipRef}
            className="pointer-events-none fixed z-[9999] hidden rounded-md bg-slate-800/95 px-2 py-1 text-xs text-white shadow-lg border border-slate-700 whitespace-normal"
          />

          <div className="relative">
            <svg
              ref={svgRef}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseLeave}
              className={isSelecting ? 'selecting-mode' : ''}
              style={{
                width: "100%",
                height: "auto", // let height follow the viewBox (dynamic chart height)
                overflow: "visible",
                fontFamily: 'system-ui, -apple-system, "Segoe UI", sans-serif',
                cursor: activeMode === 'zoom' ? 'crosshair' : activeMode === 'pan' ? (isPanning ? 'grabbing' : 'grab') : 'default',
                userSelect: activeMode === 'zoom' ? 'none' : 'auto',
                WebkitUserSelect: activeMode === 'zoom' ? 'none' : 'auto',
              }}
            />
            {/* Box selection overlay with gray mask outside selection */}
            {boxSelection && (() => {
              // Calculate chart height to match the main SVG viewBox
              const rowHeight = 19
              const minInnerHeight = 84
              const innerHeight = Math.max(minInnerHeight, years.length * rowHeight)
              const chartHeight = innerHeight + chartMargin.top + chartMargin.bottom

              // Convert DATA coordinates back to visual/SVG coordinates for overlay display
              const { svgX: startVisualX, svgY: startVisualY } = dataToScreenCoords(boxSelection.startX, boxSelection.startY)
              const { svgX: endVisualX, svgY: endVisualY } = dataToScreenCoords(boxSelection.endX, boxSelection.endY)

              // Convert to percentages based on viewBox dimensions
              const selX1 = Math.min(startVisualX, endVisualX) * 100 / chartWidth
              const selY1 = Math.min(startVisualY, endVisualY) * 100 / chartHeight
              const selX2 = Math.max(startVisualX, endVisualX) * 100 / chartWidth
              const selY2 = Math.max(startVisualY, endVisualY) * 100 / chartHeight
              const selW = selX2 - selX1
              const selH = selY2 - selY1

              return (
                <svg
                  className="absolute top-0 left-0 w-full h-full pointer-events-none"
                  viewBox={`0 0 100 100`}
                  preserveAspectRatio="none"
                >
                  {/* Gray overlay - 4 rectangles around the selection */}
                  {/* Top */}
                  <rect x="0" y="0" width="100" height={selY1} fill="rgba(128, 128, 128, 0.4)" />
                  {/* Bottom */}
                  <rect x="0" y={selY2} width="100" height={100 - selY2} fill="rgba(128, 128, 128, 0.4)" />
                  {/* Left */}
                  <rect x="0" y={selY1} width={selX1} height={selH} fill="rgba(128, 128, 128, 0.4)" />
                  {/* Right */}
                  <rect x={selX2} y={selY1} width={100 - selX2} height={selH} fill="rgba(128, 128, 128, 0.4)" />
                  {/* Selection border */}
                  <rect
                    x={selX1}
                    y={selY1}
                    width={selW}
                    height={selH}
                    fill="none"
                    stroke="rgb(59, 130, 246)"
                    strokeWidth="0.5"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
              )
            })()}
          </div>
        </div>
      )}
    </div>
  )
}

export default HighwaySegmentChart
