import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Platform,
  Dimensions,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useMap } from '@/context/MapContext';
import GroupedBarChart from '@/components/GroupedBarChart';
import Papa from 'papaparse';

// Production frontend URL for static files (matches GitHub Pages deployment)
const FRONTEND_BASE = 'https://idatavisualizationlab.github.io/RPDBv3.7';
const DATA_URL = `${FRONTEND_BASE}/files/PMIS_merged.csv`;

// Color mapping for pavement types
const PAVEMENT_COLORS = {
  CRCP: '#1f77b4',
  JRCP: '#ff7f0e',
  JPCP: '#2ca02c',
};

interface DataItem {
  COUNTY: string;
  RESPONSIBLE_DISTRICT: string;
  DETAILED_PAV_TYPE: string;
  EFF_YEAR: string;
  TX_LENGTH: string;
  TX_SIGNED_HIGHWAY_RDBD_ID?: string;
  TX_BEG_REF_MARKER_NBR?: string;
  TX_END_REF_MARKER_NBR?: string;
  MAINT_SECTION?: string;
}

interface FilterOption {
  value: string;
  label: string;
}

type LevelType = 'District' | 'County' | null;

export default function LaneMilesScreen() {
  const { theme } = useMap();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const isLandscape = windowWidth > windowHeight;

  // Data state
  const [data, setData] = useState<DataItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter state
  const [selectedLevel, setSelectedLevel] = useState<LevelType>(null);
  const [selectedLocations, setSelectedLocations] = useState<string[]>([]);
  const [selectedYears, setSelectedYears] = useState<string[]>([]);
  const [selectedPavementTypes, setSelectedPavementTypes] = useState<string[]>([]);
  const [selectedSummaryYear, setSelectedSummaryYear] = useState<string>('2022');

  // UI state
  const [filterExpanded, setFilterExpanded] = useState(true);
  const [activeFilterType, setActiveFilterType] = useState<'level' | 'location' | 'year' | 'pavement' | 'summaryYear' | null>(null);
  const [filtersApplied, setFiltersApplied] = useState(false);

  // Summary state
  const [summary, setSummary] = useState({
    totalLength: 0,
    totalCRCP: 0,
    totalJRCP: 0,
    totalJPCP: 0,
  });

  // Chart state
  const [chartLabels, setChartLabels] = useState<string[]>([]);
  const [chartDatasets, setChartDatasets] = useState<{ data: number[]; color: string; label: string }[]>([]);

  // Format location names
  const formatLocationName = (name: string) => {
    if (!name) return name;
    return name.replace(/^\s*\d+\s*[-–—_\s]+\s*/g, '');
  };

  // Fetch and parse CSV data
  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(DATA_URL);
      const csvText = await response.text();

      Papa.parse(csvText, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          const parsedData = results.data as DataItem[];
          setData(parsedData);
          calculateInitialSummary(parsedData);
          setIsLoading(false);
        },
        error: (err: Error) => {
          setError(`Failed to parse CSV: ${err.message}`);
          setIsLoading(false);
        },
      });
    } catch (err) {
      setError(`Failed to fetch data: ${err instanceof Error ? err.message : 'Unknown error'}`);
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Get available years from ALL data (summary independent of filters)
  const availableYears = useMemo(() => {
    if (data.length === 0) return [];
    const years = [...new Set(data.map((d) => d.EFF_YEAR))].filter(Boolean).sort().reverse();
    return years;
  }, [data]);

  // Calculate initial summary from selected year
  const calculateInitialSummary = useCallback((parsedData: DataItem[]) => {
    const yearToUse = selectedSummaryYear || '2022';
    const yearData = parsedData.filter((d) => d.EFF_YEAR === yearToUse);

    if (yearData.length > 0) {
      const totalLength = yearData.reduce((sum, d) => sum + (parseFloat(d.TX_LENGTH) || 0), 0);
      const totalCRCP = yearData
        .filter((d) => Number(d.DETAILED_PAV_TYPE) === 1 || d.DETAILED_PAV_TYPE === '1')
        .reduce((sum, d) => sum + (parseFloat(d.TX_LENGTH) || 0), 0);
      const totalJRCP = yearData
        .filter((d) => Number(d.DETAILED_PAV_TYPE) === 2 || d.DETAILED_PAV_TYPE === '2')
        .reduce((sum, d) => sum + (parseFloat(d.TX_LENGTH) || 0), 0);
      const totalJPCP = yearData
        .filter((d) => Number(d.DETAILED_PAV_TYPE) === 3 || d.DETAILED_PAV_TYPE === '3')
        .reduce((sum, d) => sum + (parseFloat(d.TX_LENGTH) || 0), 0);

      setSummary({ totalLength, totalCRCP, totalJRCP, totalJPCP });

      // Set initial chart data
      const pavementTypes = ['CRCP', 'JRCP', 'JPCP'];
      setChartLabels([yearToUse]);
      setChartDatasets(
        pavementTypes.map((type) => ({
          data: [type === 'CRCP' ? totalCRCP : type === 'JRCP' ? totalJRCP : totalJPCP],
          color: PAVEMENT_COLORS[type as keyof typeof PAVEMENT_COLORS],
          label: type,
        }))
      );
    }
  }, [selectedSummaryYear]);

  // Recalculate summary when selected year changes
  useEffect(() => {
    if (data.length > 0 && !filtersApplied) {
      calculateInitialSummary(data);
    }
  }, [data, selectedSummaryYear, calculateInitialSummary, filtersApplied]);

  // Get filter options
  const locationOptions = useMemo((): FilterOption[] => {
    if (!selectedLevel || data.length === 0) return [];

    const field = selectedLevel === 'District' ? 'RESPONSIBLE_DISTRICT' : 'COUNTY';
    const locations = [...new Set(data.map((d) => d[field]))].filter(Boolean).sort();

    return locations.map((loc) => ({
      value: loc,
      label: formatLocationName(loc),
    }));
  }, [data, selectedLevel]);

  const yearOptions = useMemo((): FilterOption[] => {
    if (data.length === 0 || selectedLocations.length === 0) return [];

    const field = selectedLevel === 'District' ? 'RESPONSIBLE_DISTRICT' : 'COUNTY';
    const filteredData = data.filter((d) => selectedLocations.includes(d[field]));
    const years = [...new Set(filteredData.map((d) => d.EFF_YEAR))].filter(Boolean).sort().reverse();

    return years.map((year) => ({
      value: year,
      label: year,
    }));
  }, [data, selectedLevel, selectedLocations]);

  const pavementTypeOptions: FilterOption[] = [
    { value: 'CRCP', label: 'CRCP - Continuously Reinforced' },
    { value: 'JRCP', label: 'JRCP - Jointed Reinforced' },
    { value: 'JPCP', label: 'JPCP - Jointed Plain' },
  ];

  // Count active filters
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (selectedLevel) count++;
    if (selectedLocations.length > 0) count++;
    if (selectedYears.length > 0) count++;
    if (selectedPavementTypes.length > 0) count++;
    return count;
  }, [selectedLevel, selectedLocations, selectedYears, selectedPavementTypes]);

  // Toggle selection helpers
  const toggleSelection = (
    value: string,
    selected: string[],
    setSelected: React.Dispatch<React.SetStateAction<string[]>>
  ) => {
    if (selected.includes(value)) {
      setSelected(selected.filter((v) => v !== value));
    } else {
      setSelected([...selected, value]);
    }
  };

  const selectAll = (
    options: FilterOption[],
    selected: string[],
    setSelected: React.Dispatch<React.SetStateAction<string[]>>
  ) => {
    if (selected.length === options.length) {
      setSelected([]);
    } else {
      setSelected(options.map((o) => o.value));
    }
  };

  // Apply filters
  const handleApplyFilters = () => {
    if (!selectedLevel || selectedLocations.length === 0 || selectedYears.length === 0) return;

    const field = selectedLevel === 'District' ? 'RESPONSIBLE_DISTRICT' : 'COUNTY';
    let filteredData = data.filter(
      (d) => selectedLocations.includes(d[field]) && selectedYears.includes(d.EFF_YEAR)
    );

    if (selectedPavementTypes.length > 0) {
      filteredData = filteredData.filter((d) =>
        selectedPavementTypes.some((type) => {
          const pavType = Number(d.DETAILED_PAV_TYPE);
          if (type === 'CRCP') return pavType === 1;
          if (type === 'JRCP') return pavType === 2;
          if (type === 'JPCP') return pavType === 3;
          return false;
        })
      );
    }

    // Calculate summary
    const totalLength = filteredData.reduce((sum, d) => sum + (parseFloat(d.TX_LENGTH) || 0), 0);
    const totalCRCP = filteredData
      .filter((d) => Number(d.DETAILED_PAV_TYPE) === 1 || d.DETAILED_PAV_TYPE === '1')
      .reduce((sum, d) => sum + (parseFloat(d.TX_LENGTH) || 0), 0);
    const totalJRCP = filteredData
      .filter((d) => Number(d.DETAILED_PAV_TYPE) === 2 || d.DETAILED_PAV_TYPE === '2')
      .reduce((sum, d) => sum + (parseFloat(d.TX_LENGTH) || 0), 0);
    const totalJPCP = filteredData
      .filter((d) => Number(d.DETAILED_PAV_TYPE) === 3 || d.DETAILED_PAV_TYPE === '3')
      .reduce((sum, d) => sum + (parseFloat(d.TX_LENGTH) || 0), 0);

    setSummary({ totalLength, totalCRCP, totalJRCP, totalJPCP });

    // Build chart data
    const sortedYears = [...selectedYears].sort();
    const pavementTypes = selectedPavementTypes.length > 0 ? selectedPavementTypes : ['CRCP', 'JRCP', 'JPCP'];

    const combinedData: { [key: string]: { CRCP: number; JRCP: number; JPCP: number } } = {};
    sortedYears.forEach((year) => {
      combinedData[year] = { CRCP: 0, JRCP: 0, JPCP: 0 };
    });

    filteredData.forEach((item) => {
      const year = item.EFF_YEAR;
      const length = parseFloat(item.TX_LENGTH) || 0;
      const pavType = Number(item.DETAILED_PAV_TYPE);
      if (combinedData[year]) {
        if (pavType === 1) combinedData[year].CRCP += length;
        if (pavType === 2) combinedData[year].JRCP += length;
        if (pavType === 3) combinedData[year].JPCP += length;
      }
    });

    const labels = sortedYears;
    const datasets = pavementTypes.map((type) => ({
      data: labels.map((label) => combinedData[label][type as 'CRCP' | 'JRCP' | 'JPCP'] || 0),
      color: PAVEMENT_COLORS[type as keyof typeof PAVEMENT_COLORS],
      label: type,
    }));

    setChartLabels(labels);
    setChartDatasets(datasets);
    setFiltersApplied(true);
    setFilterExpanded(false);
  };

  // Reset filters
  const handleResetFilters = () => {
    setSelectedLevel(null);
    setSelectedLocations([]);
    setSelectedYears([]);
    setSelectedPavementTypes([]);
    setFiltersApplied(false);
    calculateInitialSummary(data);
  };

  // Render sub-filter modal
  const renderSubFilterModal = () => (
    <Modal visible={activeFilterType !== null} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={[styles.subModalContent, { backgroundColor: theme.background }]}>
          <View style={styles.modalHeader}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>
              {activeFilterType === 'summaryYear' && 'Select Summary Year'}
              {activeFilterType === 'location' && `Select ${selectedLevel}s`}
              {activeFilterType === 'year' && 'Select Years'}
              {activeFilterType === 'pavement' && 'Select Pavement Types'}
            </Text>
            <TouchableOpacity onPress={() => setActiveFilterType(null)}>
              <Ionicons name="close" size={24} color={theme.text} />
            </TouchableOpacity>
          </View>

          {activeFilterType !== 'summaryYear' && (
            <TouchableOpacity
              style={[styles.selectAllRow, { borderBottomColor: theme.border }]}
              onPress={() => {
                if (activeFilterType === 'location') {
                  selectAll(locationOptions, selectedLocations, setSelectedLocations);
                } else if (activeFilterType === 'year') {
                  selectAll(yearOptions, selectedYears, setSelectedYears);
                } else if (activeFilterType === 'pavement') {
                  selectAll(pavementTypeOptions, selectedPavementTypes, setSelectedPavementTypes);
                }
              }}
            >
            <Ionicons
              name={
                (activeFilterType === 'location' && selectedLocations.length === locationOptions.length) ||
                (activeFilterType === 'year' && selectedYears.length === yearOptions.length) ||
                (activeFilterType === 'pavement' && selectedPavementTypes.length === pavementTypeOptions.length)
                  ? 'checkbox'
                  : 'square-outline'
              }
              size={22}
              color="#2563eb"
            />
            <Text style={[styles.selectAllText, { color: theme.text }]}>Select All</Text>
          </TouchableOpacity>
          )}

          <ScrollView style={styles.optionsList}>
            {activeFilterType === 'summaryYear' &&
              availableYears.map((year) => (
                <TouchableOpacity
                  key={year}
                  style={[styles.optionRow, { borderBottomColor: theme.border }]}
                  onPress={() => {
                    setSelectedSummaryYear(year);
                    setActiveFilterType(null);
                  }}
                >
                  <Ionicons
                    name={selectedSummaryYear === year ? 'radio-button-on' : 'radio-button-off'}
                    size={22}
                    color="#2563eb"
                  />
                  <Text style={[styles.optionText, { color: theme.text }]}>{year}</Text>
                </TouchableOpacity>
              ))}
            {activeFilterType === 'location' &&
              locationOptions.map((option) => (
                <TouchableOpacity
                  key={option.value}
                  style={[styles.optionRow, { borderBottomColor: theme.border }]}
                  onPress={() => toggleSelection(option.value, selectedLocations, setSelectedLocations)}
                >
                  <Ionicons
                    name={selectedLocations.includes(option.value) ? 'checkbox' : 'square-outline'}
                    size={22}
                    color="#2563eb"
                  />
                  <Text style={[styles.optionText, { color: theme.text }]}>{option.label}</Text>
                </TouchableOpacity>
              ))}

            {activeFilterType === 'year' &&
              yearOptions.map((option) => (
                <TouchableOpacity
                  key={option.value}
                  style={[styles.optionRow, { borderBottomColor: theme.border }]}
                  onPress={() => toggleSelection(option.value, selectedYears, setSelectedYears)}
                >
                  <Ionicons
                    name={selectedYears.includes(option.value) ? 'checkbox' : 'square-outline'}
                    size={22}
                    color="#2563eb"
                  />
                  <Text style={[styles.optionText, { color: theme.text }]}>{option.label}</Text>
                </TouchableOpacity>
              ))}

            {activeFilterType === 'pavement' &&
              pavementTypeOptions.map((option) => (
                <TouchableOpacity
                  key={option.value}
                  style={[styles.optionRow, { borderBottomColor: theme.border }]}
                  onPress={() => toggleSelection(option.value, selectedPavementTypes, setSelectedPavementTypes)}
                >
                  <View style={styles.pavementOption}>
                    <Ionicons
                      name={selectedPavementTypes.includes(option.value) ? 'checkbox' : 'square-outline'}
                      size={22}
                      color="#2563eb"
                    />
                    <View
                      style={[
                        styles.pavementColorDot,
                        { backgroundColor: PAVEMENT_COLORS[option.value as keyof typeof PAVEMENT_COLORS] },
                      ]}
                    />
                    <Text style={[styles.optionText, { color: theme.text }]}>{option.label}</Text>
                  </View>
                </TouchableOpacity>
              ))}
          </ScrollView>

          <TouchableOpacity style={styles.doneButton} onPress={() => setActiveFilterType(null)}>
            <Text style={styles.doneButtonText}>Done</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );

  if (isLoading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: theme.surface }]}>
        <ActivityIndicator size="large" color="#2563eb" />
        <Text style={[styles.loadingText, { color: theme.textSecondary }]}>Loading centerline miles data...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.errorContainer, { backgroundColor: theme.surface }]}>
        <Ionicons name="alert-circle" size={48} color="#ef4444" />
        <Text style={[styles.errorText, { color: theme.text }]}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={fetchData}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.surface }]}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Top Filter Panel */}
        <View style={[styles.filterCard, { backgroundColor: theme.background }]}>
          <TouchableOpacity
            style={styles.filterHeader}
            onPress={() => setFilterExpanded(!filterExpanded)}
            activeOpacity={0.7}
          >
            <View style={styles.filterHeaderLeft}>
              <View style={styles.filterIconContainer}>
                <Ionicons name="options" size={20} color="#fff" />
              </View>
              <View>
                <Text style={[styles.filterTitle, { color: theme.text }]}>Filters</Text>
                <Text style={[styles.filterSubtitle, { color: theme.textSecondary }]}>
                  {filtersApplied
                    ? `${activeFilterCount} filter${activeFilterCount > 1 ? 's' : ''} applied`
                    : 'Tap to configure filters'}
                </Text>
              </View>
            </View>
            <Ionicons
              name={filterExpanded ? 'chevron-up' : 'chevron-down'}
              size={24}
              color={theme.textSecondary}
            />
          </TouchableOpacity>

          {filterExpanded && (
            <View style={styles.filterContent}>
              {/* Filter Chips */}
              {filtersApplied && (
                <View style={styles.filterChipsContainer}>
                  {selectedLevel && (
                    <View style={[styles.filterChip, { backgroundColor: '#eff6ff' }]}>
                      <Text style={styles.filterChipText}>{selectedLevel}</Text>
                    </View>
                  )}
                  {selectedLocations.length > 0 && (
                    <View style={[styles.filterChip, { backgroundColor: '#f0fdf4' }]}>
                      <Text style={[styles.filterChipText, { color: '#059669' }]}>
                        {selectedLocations.length} location{selectedLocations.length > 1 ? 's' : ''}
                      </Text>
                    </View>
                  )}
                  {selectedYears.length > 0 && (
                    <View style={[styles.filterChip, { backgroundColor: '#fef3c7' }]}>
                      <Text style={[styles.filterChipText, { color: '#d97706' }]}>
                        {selectedYears.length} year{selectedYears.length > 1 ? 's' : ''}
                      </Text>
                    </View>
                  )}
                </View>
              )}

              {/* Level Selection */}
              <View style={styles.filterSection}>
                <Text style={[styles.filterLabel, { color: theme.text }]}>Level *</Text>
                <View style={styles.levelButtons}>
                  <TouchableOpacity
                    style={[
                      styles.levelButton,
                      selectedLevel === 'District' && styles.levelButtonActive,
                      { borderColor: theme.border },
                    ]}
                    onPress={() => {
                      setSelectedLevel('District');
                      setSelectedLocations([]);
                    }}
                  >
                    <Text
                      style={[
                        styles.levelButtonText,
                        { color: selectedLevel === 'District' ? '#fff' : theme.text },
                      ]}
                    >
                      District
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.levelButton,
                      selectedLevel === 'County' && styles.levelButtonActive,
                      { borderColor: theme.border },
                    ]}
                    onPress={() => {
                      setSelectedLevel('County');
                      setSelectedLocations([]);
                    }}
                  >
                    <Text
                      style={[
                        styles.levelButtonText,
                        { color: selectedLevel === 'County' ? '#fff' : theme.text },
                      ]}
                    >
                      County
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Location Selection */}
              {selectedLevel && (
                <View style={styles.filterSection}>
                  <Text style={[styles.filterLabel, { color: theme.text }]}>
                    {selectedLevel}s * ({selectedLocations.length} selected)
                  </Text>
                  <TouchableOpacity
                    style={[styles.filterDropdown, { backgroundColor: theme.surface, borderColor: theme.border }]}
                    onPress={() => setActiveFilterType('location')}
                  >
                    <Text style={[styles.filterDropdownText, { color: theme.textSecondary }]}>
                      {selectedLocations.length > 0
                        ? `${selectedLocations.length} ${selectedLevel}(s) selected`
                        : `Select ${selectedLevel}s`}
                    </Text>
                    <Ionicons name="chevron-down" size={20} color={theme.textSecondary} />
                  </TouchableOpacity>
                </View>
              )}

              {/* Year Selection */}
              {selectedLevel && selectedLocations.length > 0 && (
                <View style={styles.filterSection}>
                  <Text style={[styles.filterLabel, { color: theme.text }]}>
                    Years * ({selectedYears.length} selected)
                  </Text>
                  <TouchableOpacity
                    style={[styles.filterDropdown, { backgroundColor: theme.surface, borderColor: theme.border }]}
                    onPress={() => setActiveFilterType('year')}
                  >
                    <Text style={[styles.filterDropdownText, { color: theme.textSecondary }]}>
                      {selectedYears.length > 0 ? `${selectedYears.length} year(s) selected` : 'Select Years'}
                    </Text>
                    <Ionicons name="chevron-down" size={20} color={theme.textSecondary} />
                  </TouchableOpacity>
                </View>
              )}

              {/* Pavement Type Selection */}
              <View style={styles.filterSection}>
                <Text style={[styles.filterLabel, { color: theme.text }]}>Pavement Types (optional)</Text>
                <TouchableOpacity
                  style={[styles.filterDropdown, { backgroundColor: theme.surface, borderColor: theme.border }]}
                  onPress={() => setActiveFilterType('pavement')}
                >
                  <Text style={[styles.filterDropdownText, { color: theme.textSecondary }]}>
                    {selectedPavementTypes.length > 0 ? selectedPavementTypes.join(', ') : 'All Types'}
                  </Text>
                  <Ionicons name="chevron-down" size={20} color={theme.textSecondary} />
                </TouchableOpacity>
              </View>

              {/* Action Buttons */}
              <View style={styles.filterActions}>
                <TouchableOpacity
                  style={[styles.resetButton, { borderColor: theme.border }]}
                  onPress={handleResetFilters}
                >
                  <Text style={[styles.resetButtonText, { color: theme.text }]}>Reset</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.applyButton,
                    (!selectedLevel || selectedLocations.length === 0 || selectedYears.length === 0) &&
                      styles.applyButtonDisabled,
                  ]}
                  onPress={handleApplyFilters}
                  disabled={!selectedLevel || selectedLocations.length === 0 || selectedYears.length === 0}
                >
                  <Text style={styles.applyButtonText}>Apply Filters</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        {/* Summary Cards */}
        <View style={[styles.card, { backgroundColor: theme.background }]}>
          <View style={styles.summaryHeader}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Summary</Text>
            <TouchableOpacity
              style={[styles.yearSelector, { borderColor: theme.border, backgroundColor: theme.background }]}
              onPress={() => setActiveFilterType('summaryYear')}
            >
              <Text style={[styles.yearSelectorText, { color: theme.text }]}>
                {selectedSummaryYear}
              </Text>
              <Ionicons
                name="chevron-down"
                size={18}
                color={theme.text}
              />
            </TouchableOpacity>
          </View>
          <Text style={[styles.summarySubtitle, { color: theme.textSecondary }]}>
            Year {selectedSummaryYear} data
          </Text>

          <View style={[styles.summaryGrid, isLandscape && styles.summaryGridLandscape]}>
            <View style={[styles.summaryCard, isLandscape && styles.summaryCardLandscape, { backgroundColor: theme.surface }]}>
              <Text style={[styles.summaryLabel, { color: theme.textSecondary }]}>Total Centerline Miles</Text>
              <Text style={[styles.summaryValue, { color: theme.text }]}>
                {summary.totalLength.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </Text>
            </View>

            <View style={[styles.summaryCard, isLandscape && styles.summaryCardLandscape, { backgroundColor: '#eff6ff' }]}>
              <Text style={[styles.summaryLabel, { color: theme.textSecondary }]}>CRCP</Text>
              <Text style={[styles.summaryValue, { color: PAVEMENT_COLORS.CRCP }]}>
                {summary.totalCRCP.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </Text>
              <Text style={[styles.summaryPercent, { color: theme.textSecondary }]}>
                ({summary.totalLength > 0 ? ((summary.totalCRCP / summary.totalLength) * 100).toFixed(0) : 0}%)
              </Text>
            </View>

            <View style={[styles.summaryCard, isLandscape && styles.summaryCardLandscape, { backgroundColor: '#fff7ed' }]}>
              <Text style={[styles.summaryLabel, { color: theme.textSecondary }]}>JRCP</Text>
              <Text style={[styles.summaryValue, { color: PAVEMENT_COLORS.JRCP }]}>
                {summary.totalJRCP.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </Text>
              <Text style={[styles.summaryPercent, { color: theme.textSecondary }]}>
                ({summary.totalLength > 0 ? ((summary.totalJRCP / summary.totalLength) * 100).toFixed(0) : 0}%)
              </Text>
            </View>

            <View style={[styles.summaryCard, isLandscape && styles.summaryCardLandscape, { backgroundColor: '#f0fdf4' }]}>
              <Text style={[styles.summaryLabel, { color: theme.textSecondary }]}>JPCP</Text>
              <Text style={[styles.summaryValue, { color: PAVEMENT_COLORS.JPCP }]}>
                {summary.totalJPCP.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </Text>
              <Text style={[styles.summaryPercent, { color: theme.textSecondary }]}>
                ({summary.totalLength > 0 ? ((summary.totalJPCP / summary.totalLength) * 100).toFixed(0) : 0}%)
              </Text>
            </View>
          </View>
        </View>

        {/* Chart */}
        <View style={[styles.card, { backgroundColor: theme.background }]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Centerline Miles by Pavement Type</Text>

          {/* Legend */}
          <View style={styles.legend}>
            {chartDatasets.map((dataset) => (
              <View key={dataset.label} style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: dataset.color }]} />
                <Text style={[styles.legendText, { color: theme.textSecondary }]}>{dataset.label}</Text>
              </View>
            ))}
          </View>

          <View style={styles.chartWrapper}>
            <GroupedBarChart
              labels={chartLabels}
              datasets={chartDatasets}
              height={isLandscape 
                ? (chartLabels.length === 1 ? 280 : 240) 
                : (chartLabels.length === 1 ? 320 : 280)
              }
              yAxisTitle="Centerline Miles"
            />
          </View>
        </View>
      </ScrollView>

      {renderSubFilterModal()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    marginTop: 12,
    fontSize: 16,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 16,
    backgroundColor: '#2563eb',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
  filterCard: {
    margin: 12,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
    overflow: 'hidden',
  },
  filterHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  filterHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  filterIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#2563eb',
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  filterSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  filterContent: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  filterChipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 12,
    paddingBottom: 8,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2563eb',
  },
  filterSection: {
    marginTop: 14,
  },
  filterLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  levelButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  levelButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  levelButtonActive: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  levelButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  filterDropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  filterDropdownText: {
    fontSize: 14,
  },
  filterActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  resetButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  resetButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  applyButton: {
    flex: 2,
    paddingVertical: 14,
    borderRadius: 8,
    backgroundColor: '#2563eb',
    alignItems: 'center',
  },
  applyButtonDisabled: {
    backgroundColor: '#93c5fd',
  },
  applyButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  card: {
    margin: 12,
    marginTop: 0,
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 4,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  yearSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderRadius: 8,
    gap: 6,
    minWidth: 85,
  },
  yearSelectorText: {
    fontSize: 15,
    fontWeight: '600',
  },
  summarySubtitle: {
    fontSize: 12,
    marginBottom: 12,
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  summaryGridLandscape: {
    flexWrap: 'nowrap',
    justifyContent: 'space-between',
  },
  summaryCard: {
    flex: 1,
    minWidth: '45%',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  summaryCardLandscape: {
    minWidth: 0,
    flex: 1,
    maxWidth: '24%',
  },
  summaryLabel: {
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
  },
  summaryValue: {
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 4,
  },
  summaryPercent: {
    fontSize: 11,
    marginTop: 2,
  },
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
    marginVertical: 12,
    paddingHorizontal: 16,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  legendText: {
    fontSize: 12,
    fontWeight: '500',
  },
  chartWrapper: {
    marginLeft: 2,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  subModalContent: {
    maxHeight: '70%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  selectAllRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    gap: 12,
  },
  selectAllText: {
    fontSize: 15,
    fontWeight: '600',
  },
  optionsList: {
    maxHeight: 350,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 12,
  },
  optionText: {
    fontSize: 15,
    flex: 1,
  },
  pavementOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  pavementColorDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  doneButton: {
    margin: 16,
    paddingVertical: 14,
    borderRadius: 8,
    backgroundColor: '#2563eb',
    alignItems: 'center',
  },
  doneButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
