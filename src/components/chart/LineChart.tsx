"use client"

import type React from "react"
import { useRef, useState, useEffect } from "react"
import { FaDownload } from "react-icons/fa"
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  type ChartOptions,
  type ChartData,
} from "chart.js"
import { Line } from "react-chartjs-2"
// Fix: Import Chart type directly from chart.js
import type { Chart } from "chart.js"
import { useDimensions } from "@/hooks/useDimensions"

// Register ChartJS components
ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend)

// Add this type declaration for the keys
type SeasonalColorKey = 'SUMMER_EVEN' | 'SUMMER_ODD' | 'WINTER_EVEN' | 'WINTER_ODD';

// Expanded seasonal color palettes - harmonized within seasons
const SEASONAL_COLORS: Record<SeasonalColorKey, string[]> = {
  // Summer colors - orange to yellow spectrum for warm, cohesive look
  SUMMER_EVEN: [
    "#FF6B35", "#FF8C42", "#FFA552", "#FFB562", "#FFC672", "#FFD482", "#FFE092",
  ],
  SUMMER_ODD: [
    "#FF8C00", "#FFA500", "#FFB300", "#FFC107", "#FFCA28", "#FFD54F", "#FFE082",
  ],
  // Winter colors - blue to teal/green spectrum for cool, cohesive look
  WINTER_EVEN: [
    "#1E88E5", "#2196F3", "#42A5F5", "#64B5F6", "#81C784", "#66BB6A", "#4CAF50",
  ],
  WINTER_ODD: [
    "#26A69A", "#4DB6AC", "#80CBC4", "#00ACC1", "#00BCD4", "#26C6DA", "#4DD0E1",
  ]
}



// Deterministic seasonal color selection is used
 
const getColor = (label: string, index: number, chartType?: string) => {
  const lowerLabel = label.toLowerCase()

  // For seasonal charts, use our fixed color scheme
  if (chartType === "seasonal") {
    // Extract any year number from the label (e.g., "Summer 2023" -> 2023)
    const yearMatch = label.match(/\d{2,4}/) // Match 2 or 4 digit years
    const year = yearMatch ? parseInt(yearMatch[0].slice(-2)) : null // Get last 2 digits for consistency
    
    let colorKey = "";
    let colorPalette: string[] = [];
    
    if (year !== null) {
      if (lowerLabel.includes("summer")) {
        colorKey = year % 2 === 0 ? "SUMMER_EVEN" : "SUMMER_ODD";
        colorPalette = SEASONAL_COLORS[colorKey as SeasonalColorKey];
      } else if (lowerLabel.includes("winter")) {
        colorKey = year % 2 === 0 ? "WINTER_EVEN" : "WINTER_ODD";
        colorPalette = SEASONAL_COLORS[colorKey as SeasonalColorKey];
      }
    } else {
      // If we couldn't determine the season+year but it contains these keywords
      if (lowerLabel.includes("summer")) {
        colorKey = "SUMMER_EVEN"; // Default to even year color
        colorPalette = SEASONAL_COLORS[colorKey as SeasonalColorKey];
      } else if (lowerLabel.includes("winter")) {
        colorKey = "WINTER_EVEN"; // Default to even year color
        colorPalette = SEASONAL_COLORS[colorKey as SeasonalColorKey];
      }
    }
    
    if (colorPalette.length > 0) {
      // Deterministic index derived from label + index so colors don't shift
      const hashCode = (s: string) =>
        s.split("").reduce((a, b) => ((a << 5) - a) + b.charCodeAt(0) | 0, 0);
      const idx = Math.abs(hashCode(`${label}-${index}`)) % colorPalette.length;
      return colorPalette[idx];
    }
  }


}

// Convert hex color to rgba string for subtle fills
const hexToRgba = (hex: string, alpha = 1) => {
  const clean = hex.replace('#', '')
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean
  const int = parseInt(full, 16)
  const r = (int >> 16) & 255
  const g = (int >> 8) & 255
  const b = int & 255
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

interface LineChartJSProps {
  labels: number[]
  dataSets: { label: string; data: number[]; color?: string; fill?: boolean }[]
  chartType?: "default" | "seasonal"
  title?: string
  height?: number | string | "dynamic" // Added "dynamic" option
  aspectRatio?: number // Added aspect ratio option
}

const LineChartJS: React.FC<LineChartJSProps> = ({
  labels,
  dataSets,
  chartType,
  title = "Deflection (Mils)",
  height = "dynamic", // Default to dynamic height
  aspectRatio = 2, // Default aspect ratio (width:height = 2:1)
}) => {
  const chartRef = useRef<Chart<"line"> | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [dynamicHeight, setDynamicHeight] = useState<number>(400)

  // No mount-time color tracking required when using deterministic hashing

  // Use dimensions hook
  const dimensions = useDimensions(containerRef)

  // If `chartType` isn't provided, auto-detect seasonal datasets from labels
  const effectiveChartType = chartType ?? (dataSets.some((ds) => /summer|winter/i.test(ds.label)) ? 'seasonal' : 'default')

  // Calculate dynamic height based on container width and viewport
  useEffect(() => {
    if (height === "dynamic") {
      // Get viewport height
      const vh = window.innerHeight

      // Calculate height based on container width and aspect ratio
      // but cap it to ensure it doesn't get too tall or too short
      const calculatedHeight = dimensions.width / aspectRatio

      // Ensure height is between 300px and 70% of viewport height
      const minHeight = 300
      const maxHeight = vh * 0.7

      const newHeight = Math.max(minHeight, Math.min(calculatedHeight, maxHeight))
      setDynamicHeight(newHeight)
    } else if (typeof height === "number") {
      setDynamicHeight(height)
    } else if (typeof height === "string" && height.endsWith("px")) {
      setDynamicHeight(Number.parseInt(height.replace("px", "")))
    }
  }, [dimensions.width, height, aspectRatio])

  // Prepare data for Chart.js
  const data: ChartData<"line"> = {
    labels: labels.map((label) => (label != null ? label.toString() : '')),
    datasets: dataSets.map((dataset, index) => {
      const baseColor = dataset.color || getColor(dataset.label, index, effectiveChartType) || '#888888'
      return {
        label: dataset.label,
        data: dataset.data,
        borderColor: baseColor,
        backgroundColor: dataset.fill ? hexToRgba(baseColor, 0.12) : hexToRgba(baseColor, 0.04),
        fill: dataset.fill || false,
        tension: 0.4, // Adds a slight curve to the lines
        pointRadius: 4,
        pointHoverRadius: 11,
        pointBackgroundColor: baseColor,
        pointBorderColor: baseColor,
        borderWidth: 2, // Line thickness
        // Only add dashed style if specifically requested
        borderDash: dataset.label.toLowerCase().includes('dashed') ? [5, 5] : undefined,
      }
    }),
  }

  // Chart options
  const options: ChartOptions<"line"> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: "top",
        display: false, // Disable default legend, we'll use custom HTML
      },
      title: {
        display: !!title,
        text: title,
        font: {
          size: 16,
        },
      },
      tooltip: {
        mode: "index", // Show all datasets at the current x position
        intersect: false, // Don't require hovering directly over the point
        backgroundColor: "rgba(255, 255, 255, 0.9)",
        titleColor: "#333",
        bodyColor: "#333",
        borderColor: "#ddd",
        borderWidth: 1,
        padding: 10,
        boxPadding: 5,
        usePointStyle: true,
        callbacks: {
          label: (context) => `${context.dataset.label}: ${context.parsed.y.toFixed(2)}`,
        },
      },
    },
    scales: {
      x: {
        title: {
          display: true,
          text: "DMI (ft)",
          font: {
            weight: "bold",
          },
        },
        grid: {
          display: true,
          color: "#f0f0f0",
        },
      },
      y: {
        title: {
          display: true,
          text: "Deflection (Mils)",
          font: {
            weight: "bold",
          },
        },
        beginAtZero: true, // Optional: keep y-axis starting at zero
        grid: {
          display: true,
          color: "#f0f0f0",
        },
        ticks: {
          precision: 1,
        },
      },
    },
    interaction: {
      mode: "index",
      intersect: false,
    },
    elements: {
      line: {
        borderJoinStyle: "round" as const,
        borderCapStyle: "round" as const,
      },
      point: {
        radius: 3, // Default point size
        hoverRadius: 5, // Size on hover
        backgroundColor: "white", // White fill
        borderWidth: 2, // Border width
      },
    },
  }

  // Export to CSV function
  const exportToCSV = () => {
    const headerRow = ["DMI", ...dataSets.map((set) => set.label)]
    const dataRows = labels.map((label, i) => {
      const row = [label.toString()]
      dataSets.forEach((set) => {
        const value = i < set.data.length ? set.data[i] : ""
        row.push(typeof value === "number" ? value.toFixed(2) : "")
      })
      return row
    })

    const csvContent = [headerRow.join(","), ...dataRows.map((row) => row.join(","))].join("\n")
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.setAttribute("href", url)
    link.setAttribute("download", `line_chart_data.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  // Check if we have valid data to display
  const hasData = labels.length > 0 && dataSets.some((set) => set.data.some((val) => val !== null && !isNaN(val)))

  // Group datasets by season for custom legend
  const summerDatasets = dataSets.filter(ds => ds.label.toLowerCase().includes('summer'))
  const winterDatasets = dataSets.filter(ds => ds.label.toLowerCase().includes('winter'))
  const otherDatasets = dataSets.filter(ds => !ds.label.toLowerCase().includes('summer') && !ds.label.toLowerCase().includes('winter'))

  // Toggle dataset visibility
  const toggleDataset = (index: number) => {
    if (chartRef.current) {
      const chart = chartRef.current
      const meta = chart.getDatasetMeta(index)
      meta.hidden = !meta.hidden
      chart.update()
    }
  }

  return (
    <div className="w-full" ref={containerRef}>
      <div className="flex justify-between items-center mb-2">
        <div>{/* Empty div to maintain flex spacing */}</div>
        {hasData && (
          <button
            onClick={exportToCSV}
            className="bg-green-600 hover:bg-green-700 text-white py-1 px-2 rounded-md flex items-center gap-1 text-xs transition-colors"
            title="Export as CSV"
          >
            <FaDownload size={12} /> CSV
          </button>
        )}
      </div>

      {/* Custom Legend - Summer and Winter on separate lines */}
      {(summerDatasets.length > 0 || winterDatasets.length > 0) && (
        <div className="mb-3 space-y-2">
          {/* Summer Line */}
          {summerDatasets.length > 0 && (
            <div className="flex flex-wrap gap-x-4 gap-y-1 items-center">
              {summerDatasets.map((ds, idx) => {
                const datasetIndex = dataSets.indexOf(ds)
                const color = data.datasets[datasetIndex]?.borderColor as string || '#888888'
                return (
                  <button
                    key={datasetIndex}
                    onClick={() => toggleDataset(datasetIndex)}
                    className="flex items-center gap-1.5 text-xs hover:opacity-70 transition-opacity"
                  >
                    <span className="flex items-center">
                      <span className="w-2 h-0.5" style={{ backgroundColor: color }} />
                      <span className="w-2 h-2 rounded-full border-2" style={{ backgroundColor: color, borderColor: color }} />
                      <span className="w-2 h-0.5" style={{ backgroundColor: color }} />
                    </span>
                    <span className="text-gray-700">{ds.label}</span>
                  </button>
                )
              })}
            </div>
          )}
          {/* Winter Line */}
          {winterDatasets.length > 0 && (
            <div className="flex flex-wrap gap-x-4 gap-y-1 items-center">
              {winterDatasets.map((ds, idx) => {
                const datasetIndex = dataSets.indexOf(ds)
                const color = data.datasets[datasetIndex]?.borderColor as string || '#888888'
                return (
                  <button
                    key={datasetIndex}
                    onClick={() => toggleDataset(datasetIndex)}
                    className="flex items-center gap-1.5 text-xs hover:opacity-70 transition-opacity"
                  >
                    <span className="flex items-center">
                      <span className="w-2 h-0.5" style={{ backgroundColor: color }} />
                      <span className="w-2 h-2 rounded-full border-2" style={{ backgroundColor: color, borderColor: color }} />
                      <span className="w-2 h-0.5" style={{ backgroundColor: color }} />
                    </span>
                    <span className="text-gray-700">{ds.label}</span>
                  </button>
                )
              })}
            </div>
          )}
          {/* Other datasets if any */}
          {otherDatasets.length > 0 && (
            <div className="flex flex-wrap gap-x-4 gap-y-1 items-center">
              {otherDatasets.map((ds, idx) => {
                const datasetIndex = dataSets.indexOf(ds)
                const color = data.datasets[datasetIndex]?.borderColor as string || '#888888'
                return (
                  <button
                    key={datasetIndex}
                    onClick={() => toggleDataset(datasetIndex)}
                    className="flex items-center gap-1.5 text-xs hover:opacity-70 transition-opacity"
                  >
                    <span className="flex items-center">
                      <span className="w-2 h-0.5" style={{ backgroundColor: color }} />
                      <span className="w-2 h-2 rounded-full border-2" style={{ backgroundColor: color, borderColor: color }} />
                      <span className="w-2 h-0.5" style={{ backgroundColor: color }} />
                    </span>
                    <span className="text-gray-700">{ds.label}</span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}

      <div style={{ height: `${dynamicHeight}px` }}>
        <Line ref={chartRef} data={data} options={options} />
      </div>

    </div>
  )
}

    export default LineChartJS
