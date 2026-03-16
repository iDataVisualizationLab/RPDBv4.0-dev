"use client"

import type React from "react"
import { useEffect, useState, useCallback, useMemo } from "react"
import { Button } from "@/components/ui/button"
import dynamic from "next/dynamic"
import { components } from "react-select"
import { useGlobalLoading } from "@/context/GlobalLoadingContext"
import { getLookupList, getPmisYears, getPmisLaneMiles, getPmisLaneMilesSummary } from "@/lib/api"
import { useSideNavContext } from "@/context/SideNavContext"
import { useDialog } from '@/context/ModalContext';
import SearchSelect from "@/components/ui/SearchSelect"

// Load Plotly.js dynamically
const Plot = dynamic(() => import("react-plotly.js"), {
  ssr: false,
})

// Select component with loading state
const Select = dynamic(() => import("react-select"), {
  ssr: false,
})

// Color mapping for pavement types
const pavementTypeColors = {
  CRCP: "rgb(31, 119, 180)", // Blue
  JRCP: "rgb(255, 127, 14)", // Orange
  JPCP: "rgb(44, 160, 44)", // Green
}

const LaneMiles = () => {

  const { setLoading } = useGlobalLoading()
  const { selectedResource } = useSideNavContext();
  const [isLoading, setIsLoading] = useState<boolean>(false)
  const [initialLoading, setInitialLoading] = useState(true)

  const [yearOptions, setYearOptions] = useState<{ value: string; label: string }[]>([])
  const [districtOptions, setDistrictOptions] = useState<any[]>([])
  const [countyOptions, setCountyOptions] = useState<any[]>([])
  const [pavementTypeOptions, setPavementTypeOptions] = useState<any[]>([])

  const [selectedLevel, setSelectedLevel] = useState<{ intId: number; strName: string } | null>(null)
  const [selectedYears, setSelectedYears] = useState<string[]>([])
  const [selectedDistrict, setSelectedDistrict] = useState<string[]>([])
  const [selectedCounty, setSelectedCounty] = useState<string[]>([])
  const [selectedPavementTypes, setSelectedPavementTypes] = useState<string[]>([])

  const [selectedSummaryYear, setSelectedSummaryYear] = useState<number>(2022)
  const [isFiltered, setIsFiltered] = useState<boolean>(false)
  const [chartData, setChartData] = useState<any[]>([])
  const [chartLayout, setChartLayout] = useState<any>({})
  type YearSummary = {
    totalLength: number
    totalCRCP: number
    totalJRCP: number
    totalJPCP: number
  }

  const [summary, setSummary] = useState<Record<number, YearSummary>>({})
  const [averages, setAverages] = useState<YearSummary>({
    totalLength: 0,
    totalCRCP: 0,
    totalJRCP: 0,
    totalJPCP: 0,
  })

  const dialog = useDialog();
  // ================================ Help ======================================================
  const calculateSummaryFromRows = (rows: any[]) => {
    const out = {
      totalLength: 0,
      totalCRCP: 0,
      totalJRCP: 0,
      totalJPCP: 0,
    }

    rows.forEach(r => {
      const len = Number(r.fltLength) || 0

      out.totalLength += len

      if (r.strPavement === "CRCP") out.totalCRCP += len
      if (r.strPavement === "JRCP") out.totalJRCP += len
      if (r.strPavement === "JPCP") out.totalJPCP += len
    })

    return out
  }
  // ================================ Options ======================================================

  const levelOptions = useMemo(
    () => [
      { intId: 1, strName: "District" },
      { intId: 2, strName: "County" },
    ],
    [],
  )

  useEffect(() => {
    async function loadLookups() {
      try {
        const [districts, counties, pavements] = await Promise.all([
          getLookupList("lkDistrict"),
          getLookupList("lkCounty"),
          getLookupList("lkPavementType"),
        ])
        setDistrictOptions(
          districts.map((d: any) => ({
            value: String(d.intId),
            label: d.strName,
          }))
        )

        setCountyOptions(
          counties.map((c: any) => ({
            value: String(c.intId),
            label: c.strName,
          }))
        )

        setPavementTypeOptions(
          pavements
            .filter((p: any) =>
              ["CRCP", "JRCP", "JPCP"].includes(p.strName)
            )
            .map((p: any) => ({
              value: String(p.intId),
              label: p.strName
            }))
        )
      } catch (e) {
        console.error("Failed loading PMIS lookups", e)
      }
    }
    loadLookups()
  }, [])
  useEffect(() => {
    async function reloadYears() {
      try {
        // no level selected → load all years
        if (!selectedLevel) {
          const years = await getPmisYears(Number(selectedResource))
          setYearOptions(years.map(y => ({ value: String(y), label: String(y) })))
          return
        }

        const level = selectedLevel.strName

        const districtIds =
          level === "District"
            ? selectedDistrict.map(Number)
            : []

        const countyIds =
          level === "County"
            ? selectedCounty.map(Number)
            : []

        const years = await getPmisYears(
          Number(selectedResource),
          districtIds,
          countyIds
        )

        setYearOptions(
          years.map(y => ({
            value: String(y),
            label: String(y),
          }))
        )

        // remove invalid selected years
        setSelectedYears(prev =>
          prev.filter(y => years.includes(Number(y)))
        )

      } catch (e) {
        console.error("Failed loading years:", e)
      }
    }

    reloadYears()

  }, [
    selectedDistrict,
    selectedCounty,
    selectedLevel,
    selectedResource,
  ])
  // Custom MenuList component for multi-select with "Select All" option
  const MenuList = ({ children, ...props }: any) => {
    const selectProps = props.selectProps
    const [selectAll, setSelectAll] = useState(false)

    const allSelected = useMemo(() => {
      const selectedValues = (selectProps.value || []).map((item: any) => item.value)
      return (
        selectProps.options.length > 0 &&
        selectProps.options.every((option: any) => selectedValues.includes(option.value))
      )
    }, [selectProps.value, selectProps.options])

    const toggleSelectAll = () => {
      if (allSelected) {
        selectProps.onChange([], { action: "clear" })
      } else {
        selectProps.onChange(selectProps.options, { action: "select-option" })
      }
      setSelectAll(!selectAll)
    }

    return (
      <components.MenuList {...props}>
        <div className="px-2 py-1">
          <div className="flex items-center gap-2">
            <div className="relative inline-block">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={toggleSelectAll}
                className="peer w-4 h-4 border border-gray-300 rounded bg-white 
                  checked:bg-blue-600 checked:border-blue-600 hover:border-blue-500 
                  focus:outline-none focus:ring-2 focus:ring-blue-500 
                  focus:ring-offset-0 transition-colors cursor-pointer appearance-none"
              />
              {allSelected && (
                <svg
                  className="absolute top-0 left-0 w-4 h-4 pointer-events-none text-white"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M4 8l2 2 6-6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </div>
            <span className="text-sm text-gray-700 select-none cursor-pointer" onClick={toggleSelectAll}>
              Select All
            </span>
          </div>
        </div>
        {children}
      </components.MenuList>
    )
  }

  // Custom Option component for multi-select checkboxes
  const Option = ({ children, isSelected, innerProps, ...props }: any) => {
    const handleSelect = (e: React.MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()
      props.selectOption(props.data)
    }

    return (
      <div className="flex items-center gap-2 px-2 py-1 hover:bg-gray-100" {...innerProps}>
        <div className="relative inline-block">
          <input
            type="checkbox"
            checked={isSelected}
            onChange={() => null}
            onClick={handleSelect}
            className="peer w-4 h-4 border border-gray-300 rounded bg-white 
              checked:bg-blue-600 checked:border-blue-600 hover:border-blue-500 
              focus:outline-none focus:ring-2 focus:ring-blue-500 
              focus:ring-offset-0 transition-colors cursor-pointer appearance-none"
          />
          {isSelected && (
            <svg
              className="absolute top-0 left-0 w-4 h-4 pointer-events-none text-white"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M4 8l2 2 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </div>
        <span className="text-sm text-gray-700 select-none cursor-pointer">{children}</span>
      </div>
    )
  }

  // ======================================== Init ==============================================

  useEffect(() => {
    setLoading(initialLoading)
  }, [initialLoading, setLoading])

  const loadInitialSummary = useCallback(async () => {
    setIsLoading(true)

    try {
      const rows = await getPmisLaneMilesSummary(Number(selectedResource))

      const summaryByYear: Record<number, any> = {}

      rows.forEach((r: any) => {
        const year = r.intYear

        if (!summaryByYear[year]) {
          summaryByYear[year] = {
            totalLength: 0,
            totalCRCP: 0,
            totalJRCP: 0,
            totalJPCP: 0,
          }
        }
        summaryByYear[year].totalLength = r.fltLength + (summaryByYear[year].totalLength || 0)
        if (r.strPavement === "CRCP")
          summaryByYear[year].totalCRCP = r.fltLength
        else if (r.strPavement === "JRCP")
          summaryByYear[year].totalJRCP = r.fltLength
        else if (r.strPavement === "JPCP")
          summaryByYear[year].totalJPCP = r.fltLength
      })

      setSummary(summaryByYear)

      const summary = summaryByYear[selectedSummaryYear]
      // Set initial chart data
      const initialChartData = [
        {
          x: [selectedSummaryYear],
          y: [summary.totalCRCP],
          type: "bar",
          name: "CRCP",
          marker: { color: pavementTypeColors.CRCP },
        },
        {
          x: [selectedSummaryYear],
          y: [summary.totalJRCP],
          type: "bar",
          name: "JRCP",
          marker: { color: pavementTypeColors.JRCP },
        },
        {
          x: [selectedSummaryYear],
          y: [summary.totalJPCP],
          type: "bar",
          name: "JPCP",
          marker: { color: pavementTypeColors.JPCP },
        },
      ]

      setChartData(initialChartData)
      setChartLayout({
        title: `Centerline Miles by Pavement Type (${selectedSummaryYear})`,
        xaxis: { title: "Year" },
        yaxis: { title: "Length (Centerline Miles)" },
        showlegend: true,
        barmode: "group",
        legend: {
          x: 1.1,
          y: 0.9,
          xanchor: "left",
          yanchor: "top",
          bgcolor: "rgba(255,255,255,0.9)",
          bordercolor: "lightgray",
          borderwidth: 1,
          font: { size: 12 },
          itemsizing: "constant",
        },
        margin: { t: 50, r: 200, b: 50, l: 80 },
        autosize: true,
      })
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadInitialSummary().finally(() => {
      setIsLoading(false)
      setInitialLoading(false)
    })
  }, [loadInitialSummary])

  const availableYears = useMemo(() => {
    return Object.keys(summary)
      .map(Number)
      .sort((a, b) => b - a)
  }, [summary])

  const yearData = useMemo(() => {
    return summary[selectedSummaryYear] ?? {
      totalLength: 0,
      totalCRCP: 0,
      totalJRCP: 0,
      totalJPCP: 0,
    }
  }, [summary, selectedSummaryYear])

  // Update chart when summary year changes (only when no filter is active)
  useEffect(() => {
    if (isFiltered) return
    const ys = summary[selectedSummaryYear]
    if (!ys) return
    setChartData([
      { x: [selectedSummaryYear], y: [ys.totalCRCP], type: "bar", name: "CRCP", marker: { color: pavementTypeColors.CRCP } },
      { x: [selectedSummaryYear], y: [ys.totalJRCP], type: "bar", name: "JRCP", marker: { color: pavementTypeColors.JRCP } },
      { x: [selectedSummaryYear], y: [ys.totalJPCP], type: "bar", name: "JPCP", marker: { color: pavementTypeColors.JPCP } },
    ])
    setChartLayout((prev: any) => ({
      ...prev,
      title: `Centerline Miles by Pavement Type (${selectedSummaryYear})`,
    }))
  }, [selectedSummaryYear, summary, isFiltered])

  // ======================================== Event ==============================================

  const handleApplyFilter = useCallback(async () => {
    if (!selectedLevel) {
      dialog.alert("Error", "Please select level", "error")
      return
    }

    setIsLoading(true)

    try {


      const level = selectedLevel.strName

      const districtIds =
        level === "District"
          ? selectedDistrict.map(Number)
          : []

      const countyIds =
        level === "County"
          ? selectedCounty.map(Number)
          : []
      const rows = await getPmisLaneMiles(
        Number(selectedResource),
        selectedYears.map(Number),
        districtIds,
        countyIds,
        selectedPavementTypes.map(Number)
      )

      if (!rows.length) {
        dialog.alert("No data found")
        setIsLoading(false)
        return
      }

      /* =============================
         Build chart directly
         ============================= */

      const grouped: Record<string, any> = {}

      rows.forEach(r => {
        const key = `${r.intYear} - ${selectedLevel.strName === "District"
          ? r.strDistrict
          : r.strCounty
          }`

        if (!grouped[key]) {
          grouped[key] = { CRCP: 0, JRCP: 0, JPCP: 0 }
        }

        if (r.strPavement === "CRCP") grouped[key].CRCP += r.fltLength
        if (r.strPavement === "JRCP") grouped[key].JRCP += r.fltLength
        if (r.strPavement === "JPCP") grouped[key].JPCP += r.fltLength
      })

      const xLabels = Object.keys(grouped)

      const makeTrace = (type: "CRCP" | "JRCP" | "JPCP") => ({
        uid: type,
        x: xLabels,
        y: xLabels.map(l => grouped[l][type]),
        type: "bar",
        name: type,
        marker: { color: pavementTypeColors[type] },
      })

      setChartData([
        makeTrace("CRCP"),
        makeTrace("JRCP"),
        makeTrace("JPCP"),
      ])
      setChartLayout({
        title: `Centerline Miles by Year and ${selectedLevel.strName}`,

        uirevision: "lane-miles",
        xaxis: {
          title: "", // No title needed as labels are self-explanatory
          tickangle: -45, // 45-degree angle for better readability
          automargin: true,
          tickfont: { size: 10 },
        },
        yaxis: { title: "Length (Centerline Miles)" },
        barmode: "group",
        autosize: true,
        margin: { t: 130, r: 200, b: 160, l: 120 }, // Increased right margin for legend
        showlegend: true,
        legend: {
          x: 1.1,
          y: 0.9,
          xanchor: "left",
          yanchor: "top",
          bgcolor: "rgba(255,255,255,0.9)",
          bordercolor: "lightgray",
          borderwidth: 1,
          font: { size: 12 },
          itemsizing: "constant",
          traceorder: "normal",
        },
        paper_bgcolor: "white",
        plot_bgcolor: "rgba(249, 250, 251, 0.5)",
      })
      setAverages(calculateSummaryFromRows(rows))
      setIsFiltered(true)

    } finally {
      setIsLoading(false)
    }
  }, [
    selectedResource,
    selectedYears,
    selectedDistrict,
    selectedCounty,
    selectedPavementTypes,
    selectedLevel
  ])

  // Reset all filters
  const resetFilters = useCallback(() => {
    setSelectedLevel(null)
    setSelectedYears([])
    setSelectedDistrict([])
    setSelectedCounty([])
    setSelectedPavementTypes([])
    setIsFiltered(false)
    setChartData([])
    loadInitialSummary()
  }, [])

  // Export data to CSV
  const exportToCSV = useCallback(() => {
    if (!chartData || chartData.length === 0) {
      dialog.alert("Error", "No data to export. Please apply filters first.", "error")
      return
    }

    try {
      const level = selectedLevel?.strName
      const locations = chartData[0]?.x

      if (!locations || !Array.isArray(locations)) {
        dialog.alert("Error", "Error exporting data. Please try again.", "error")
        return
      }

      const pavementTypes = chartData.map((trace) => trace.name)
      const csvRows = []
      const headers = [level, "Year", ...pavementTypes]
      csvRows.push(headers.join(","))

      locations.forEach((location, index) => {
        selectedYears.forEach((year) => {
          const row = [
            location,
            year,
            ...pavementTypes.map((type) => {
              const traceIndex = chartData.findIndex((trace) => trace.name === type)
              const value = chartData[traceIndex]?.y[index]
              return value === undefined || value === null ? "0" : value.toString()
            }),
          ]
          csvRows.push(row.join(","))
        })
      })

      const csvContent = csvRows.join("\n")
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
      const url = URL.createObjectURL(blob)

      const link = document.createElement("a")
      link.setAttribute("href", url)
      link.setAttribute("download", `lane_miles_${new Date().toISOString().slice(0, 10)}.csv`)
      link.style.visibility = "hidden"
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    } catch (error) {
      console.error("Error exporting data:", error)
      dialog.alert("Error", "Error exporting data. Please check the console for details.", "error")
    }
  }, [chartData, selectedLevel, selectedYears])


  if (initialLoading) return null

  return (

    <div className="h-full overflow-x-hidden w-full max-w-full">
      <section className="h-full px-0.5 md:px-4 py-1 md:py-4 w-full max-w-full">
        <div className="flex flex-col gap-y-1.5 md:gap-y-3 w-full max-w-full">
          <div className="md:block bg-white border rounded-lg p-4 shadow-sm max-w-7xl w-full mx-auto">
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
                      Select <strong>Level</strong> (District or County)
                    </li>
                    <li>
                      Select one or more <strong>Districts/Counties</strong>
                    </li>
                    <li>
                      Select one or more <strong>Years</strong>
                    </li>
                    <li>
                      Optionally select <strong>Pavement Types</strong>
                    </li>
                  </ol>
                  <p>Then click Apply Filters to generate the chart.</p>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-center gap-3">
              {/* Filter selections */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 w-full">
                {/* Level selection */}
                <div>
                  <label className="block text-sm font-semibold mb-1">Level</label>

                  <SearchSelect
                    options={levelOptions}
                    value={selectedLevel ? selectedLevel.intId : null}
                    onChange={v => {
                      if (v) {
                        setSelectedLevel({ intId: v as number, strName: levelOptions.find(l => l.intId === v)?.strName || "" })
                      } else {
                        setSelectedLevel(null)
                      }
                    }}
                  />

                </div>

                {/* District/County selection */}
                {selectedLevel?.strName === "District" ? (
                  <div>
                    <label className="block text-sm font-semibold mb-1">Districts</label>
                    <Select
                      isMulti
                      closeMenuOnSelect={false}
                      hideSelectedOptions={false}
                      controlShouldRenderValue={false}
                      components={{ MenuList, Option }}
                      className="multi-select"
                      options={districtOptions}
                      value={districtOptions.filter((option) => selectedDistrict.includes(option.value))}
                      onChange={(newValue: unknown) => {
                        const selectedOptions = newValue as Array<{ value: string; label: string }>
                        setSelectedDistrict(selectedOptions ? selectedOptions.map((option) => option.value) : [])
                      }}
                      placeholder={
                        !selectedLevel
                          ? "Select Level first"
                          : selectedDistrict.length > 0
                            ? `${selectedDistrict.length} district${selectedDistrict.length > 1 ? 's' : ''} selected`
                            : "Select Districts"
                      }
                      isDisabled={!selectedLevel}
                      isSearchable={true}
                      maxMenuHeight={300}
                    />
                  </div>
                ) : selectedLevel?.strName === "County" ? (
                  <div>
                    <label className="block text-sm font-semibold mb-1">Counties</label>
                    <Select
                      isMulti
                      closeMenuOnSelect={false}
                      hideSelectedOptions={false}
                      controlShouldRenderValue={false}
                      components={{ MenuList, Option }}
                      className="multi-select"
                      options={countyOptions}
                      value={countyOptions.filter((option) => selectedCounty.includes(option.value))}
                      onChange={(newValue: unknown) => {
                        const selectedOptions = newValue as Array<{ value: string; label: string }>
                        setSelectedCounty(selectedOptions ? selectedOptions.map((option) => option.value) : [])
                      }}
                      placeholder={
                        !selectedLevel
                          ? "Select Level first"
                          : selectedCounty.length > 0
                            ? `${selectedCounty.length} count${selectedCounty.length > 1 ? 'ies' : 'y'} selected`
                            : "Select Counties"
                      }
                      isDisabled={!selectedLevel}
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-sm font-semibold mb-1">Districts/Counties</label>
                    <Select isDisabled={true} placeholder="Select Level first" />
                  </div>
                )}

                {/* Years selection */}
                <div>
                  <label className="block text-sm font-semibold mb-1">Years</label>
                  <Select
                    isMulti
                    closeMenuOnSelect={false}
                    hideSelectedOptions={false}
                    controlShouldRenderValue={false}
                    components={{ MenuList, Option }}
                    className="multi-select"
                    options={yearOptions}
                    value={yearOptions.filter((option) => selectedYears.includes(option.value))}
                    onChange={(selectedOptions) =>
                      setSelectedYears(
                        selectedOptions
                          ? (selectedOptions as Array<{ value: string; label: string }>).map((option) => option.value)
                          : [],
                      )
                    }
                    placeholder={
                      !selectedLevel
                        ? "Select Level first"
                        : (selectedLevel.strName === "District" && !selectedDistrict.length) ||
                          (selectedLevel.strName === "County" && !selectedCounty.length)
                          ? `Select ${selectedLevel.strName}s first`
                          : selectedYears.length > 0
                            ? `${selectedYears.length} year${selectedYears.length > 1 ? 's' : ''} selected`
                            : "Select Years"
                    }
                    isSearchable={true}
                    maxMenuHeight={300}
                    isDisabled={
                      !selectedLevel ||
                      (selectedLevel.strName === "District" && !selectedDistrict.length) ||
                      (selectedLevel.strName === "County" && !selectedCounty.length)
                    }
                  />
                </div>

                {/* Pavement Types */}
                <div>
                  <label className="block text-sm font-semibold mb-1">Pavement Types</label>
                  <Select
                    isMulti
                    closeMenuOnSelect={false}
                    hideSelectedOptions={false}
                    controlShouldRenderValue={false}
                    components={{ MenuList, Option }}
                    className="multi-select"
                    options={pavementTypeOptions}
                    value={pavementTypeOptions.filter((option) =>
                      selectedPavementTypes.includes(option.value)
                    )}

                    onChange={(newValue) => {
                      const selectedOptions = newValue as Array<{ value: string; label: string }>
                      setSelectedPavementTypes(
                        selectedOptions ? selectedOptions.map(o => o.value) : []
                      )
                    }}
                    placeholder={
                      !selectedLevel
                        ? "Select Level first"
                        : (selectedLevel.strName === "District" && !selectedDistrict.length) ||
                          (selectedLevel.strName === "County" && !selectedCounty.length)
                          ? `Select ${selectedLevel.strName}s first`
                          : !selectedYears.length
                            ? "Select Years first"
                            : selectedPavementTypes.length > 0
                              ? `${selectedPavementTypes.length} type${selectedPavementTypes.length > 1 ? 's' : ''} selected`
                              : "Select pavement types..."
                    }
                    isSearchable={true}
                    maxMenuHeight={300}
                    isDisabled={
                      !selectedLevel ||
                      (selectedLevel.strName === "District" && !selectedDistrict.length) ||
                      (selectedLevel.strName === "County" && !selectedCounty.length) ||
                      !selectedYears.length
                    }
                  />
                </div>
              </div>

              {/* Action Buttons*/}
              <div className="flex flex-wrap justify-center gap-2 mt-2">
                <Button
                  onClick={handleApplyFilter}
                  className="bg-blue-600 text-white hover:bg-blue-700 flex items-center gap-1 px-3 py-1 h-8 text-sm"
                  disabled={isLoading}
                >
                  Apply Filters
                </Button>

                <Button
                  onClick={resetFilters}
                  className="bg-gray-200 text-gray-700 hover:bg-gray-300 h-8 px-3 py-1 text-sm"
                  disabled={isLoading}
                >
                  Reset
                </Button>

                <button
                  onClick={exportToCSV}
                  className="px-3 py-1 bg-green-600 text-white text-sm rounded-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-opacity-50 transition-colors flex items-center gap-1 h-8"
                  title="Export to CSV"
                  disabled={!chartData || chartData.length === 0}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" fill="currentColor" viewBox="0 0 16 16">
                    <path d="M.5 9.9a.5.5 0 0 1 .5.5v2.5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-2.5a.5.5 0 0 1 1 0v2.5a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2v-2.5a.5.5 0 0 1 .5-.5z" />
                    <path d="M7.646 11.854a.5.5 0 0 0 .708 0l3-3a.5.5 0 0 0-.708-.708L8.5 10.293V1.5a.5.5 0 0 0-1 0v8.793L5.354 8.146a.5.5 0 1 0-.708.708l3 3z" />
                  </svg>
                  Export
                </button>
              </div>
            </div>
          </div>

          {/* Data Summary */}
          <div className="bg-white border rounded-lg p-0.5 md:p-4 shadow-sm max-w-7xl w-full mx-auto min-w-0">
            <div className="flex items-center gap-1.5 md:gap-2 mb-0.5 md:mb-2">
              <h2 className="text-sm md:text-lg font-semibold">Summary</h2>

              <select
                value={selectedSummaryYear}
                onChange={(e) => setSelectedSummaryYear(Number(e.target.value))}
                className="text-xs md:text-sm px-2 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                {availableYears.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
              <div className="relative group">
                <div className="w-4 h-4 md:w-5 md:h-5 rounded-full bg-gray-200 flex items-center justify-center cursor-help text-gray-600 hover:bg-gray-300 transition-colors">
                  <span className="text-xs font-bold">i</span>
                </div>
                <div className="absolute left-0 top-full mt-2 w-72 bg-white shadow-lg rounded-lg p-3 text-sm text-gray-700 invisible group-hover:visible opacity-0 group-hover:opacity-100 transition-opacity z-50 border border-gray-200">
                  <p className="mb-2">
                    <strong>Centerline Miles Analysis Summary</strong>
                  </p>
                  <p className="mb-2">
                    This summary displays the total centerline miles across Texas, broken down by concrete pavement types:
                  </p>
                  <ul className="list-disc pl-5 mb-2">
                    <li>
                      <span className="text-blue-700 font-medium">CRCP</span>: Continuously Reinforced Concrete Pavement
                    </li>
                    <li>
                      <span className="text-orange-700 font-medium">JRCP</span>: Jointed Reinforced Concrete Pavement
                    </li>
                    <li>
                      <span className="text-green-700 font-medium">JPCP</span>: Jointed Plain Concrete Pavement
                    </li>
                  </ul>
                </div>
              </div>
            </div>
            {/* Mobile: Compact 4-column grid, Desktop: Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-0.5 md:gap-4 w-full max-w-full min-w-0">
              {/* Mobile and Desktop - same structure, different styling */}
              <div className="bg-gray-50 p-0.5 md:p-3 rounded min-w-0">
                <div className="text-[10px] md:text-sm text-gray-500 leading-tight">Total Centerline Miles</div>
                <div className="text-xs md:text-xl font-bold mt-0.5 md:mt-1">
                  {isLoading ? (
                    <div className="h-4 md:h-6 w-16 md:w-24 bg-gray-200 animate-pulse rounded"></div>
                  ) : (
                    <span className="text-[10px] md:text-base">
                      {yearData.totalLength?.toLocaleString(undefined, { maximumFractionDigits: 0 })} <span className="hidden md:inline">miles</span><span className="md:hidden">mi</span>
                    </span>
                  )}
                </div>
              </div>
              <div className="bg-blue-50 p-0.5 md:p-3 rounded min-w-0">
                <div className="text-[10px] md:text-sm text-gray-500 leading-tight">CRCP</div>
                <div className="text-xs md:text-xl font-bold text-blue-700 mt-0.5 md:mt-1">
                  <span className="text-[10px] md:text-base">
                    {yearData.totalCRCP?.toLocaleString(undefined, { maximumFractionDigits: 0 })} <span className="hidden md:inline">miles</span><span className="md:hidden">mi</span>
                  </span>
                </div>
                <div className="text-[9px] md:text-xs text-gray-500 mt-0.5">
                  ({(((yearData.totalCRCP || 0) / (yearData.totalLength || 1)) * 100).toFixed(0)}%)
                </div>
              </div>
              <div className="bg-orange-50 p-0.5 md:p-3 rounded min-w-0">
                <div className="text-[10px] md:text-sm text-gray-500 leading-tight">JRCP</div>
                <div className="text-xs md:text-xl font-bold text-orange-700 mt-0.5 md:mt-1">
                  <span className="text-[10px] md:text-base">
                    {yearData.totalJRCP?.toLocaleString(undefined, { maximumFractionDigits: 0 })} <span className="hidden md:inline">miles</span><span className="md:hidden">mi</span>
                  </span>
                </div>
                <div className="text-[9px] md:text-xs text-gray-500 mt-0.5">
                  ({(((yearData.totalJRCP || 0) / (yearData.totalLength || 1)) * 100).toFixed(0)}%)
                </div>
              </div>
              <div className="bg-green-50 p-0.5 md:p-3 rounded min-w-0">
                <div className="text-[10px] md:text-sm text-gray-500 leading-tight">JPCP</div>
                <div className="text-xs md:text-xl font-bold text-green-700 mt-0.5 md:mt-1">
                  <span className="text-[10px] md:text-base">
                    {yearData.totalJPCP?.toLocaleString(undefined, { maximumFractionDigits: 0 })} <span className="hidden md:inline">miles</span><span className="md:hidden">mi</span>
                  </span>
                </div>
                <div className="text-[9px] md:text-xs text-gray-500 mt-0.5">
                  ({(((yearData.totalJPCP || 0) / (yearData.totalLength || 1)) * 100).toFixed(0)}%)
                </div>
              </div>
            </div>
            <div className="text-xs text-gray-500 mt-1 md:mt-2 hidden md:block">
              This summary shows the total centerline miles across all years, broken down by pavement type. Values will
              update when filters are applied.
            </div>
          </div>

          {/* Chart */}
          <div className="bg-white border rounded-lg p-0.5 md:p-4 shadow-sm max-w-7xl w-full mx-auto">
            <div className="w-full" style={{ minHeight: "280px" }}>
              {chartData && chartData.length > 0 ? (
                <Plot
                  data={chartData}
                  layout={chartLayout}
                  config={{
                    responsive: true,
                    displayModeBar: true,
                    displaylogo: false,
                    modeBarButtonsToRemove: ["lasso2d", "select2d"],
                  }}
                  style={{ width: "100%", height: "600px" }}
                  useResizeHandler={true}
                />
              ) : !isLoading && (
                <div className="flex items-center justify-center h-[280px] md:h-[400px] w-full bg-gray-50 rounded-lg border">
                  <div className="text-sm md:text-lg text-gray-500">
                    No chart data to display. Please apply filters.
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile UI removed — filters are handled natively in mobile app */}
      </section>
    </div>

  )
}

export default LaneMiles