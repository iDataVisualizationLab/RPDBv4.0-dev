import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  StyleSheet,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Svg, Circle, G, Text as SvgText } from 'react-native-svg';
import GroupedBarChart from '@/components/GroupedBarChart';
import DualAxisLineChart from '@/components/DualAxisLineChart';
import { useAuthedFetch } from '@/hooks/useAuthedFetch';

const API_BASE = 'https://txrpdb-backend.azurewebsites.net';
const RESOURCE_ID = 1;

interface HighwayOption {
  value: string;
  label: string;
  highwayId: number;
  roadbedId: number;
}

interface CountyOption {
  value: number;
  label: string;
}

interface Segment {
  intSegmentId: number;
  intRMStart: number;
  chrRMStartSuffix: string | null;
  fltDispStart: number;
  intRMEnd: number;
  chrRMEndSuffix: string | null;
  fltDispEnd: number;
  fltLength: number;
}

interface YearlyData {
  effYear: number;
  weightedConditionScore: number;
  weightedDistressScore: number;
  weightedRideScore: number;
  acpPatches?: number;
  pccPatches?: number;
  spalledCracks?: number;
  punchouts?: number;
  jcpFailedJoints?: number;
  jcpFailures?: number;
  jcpLongCracks?: number;
  jcpPCCPatches?: number;
  jcpShatteredSlabs?: number;
}

type ScoreType = 'condition' | 'distress' | 'ride';

const getScoreCategory = (scoreType: ScoreType, score: number): string => {
  if (scoreType === 'condition' || scoreType === 'distress') {
    if (score < 35) return 'Very Poor';
    if (score < 50) return 'Poor';
    if (score < 70) return 'Fair';
    if (score < 90) return 'Good';
    return 'Very Good';
  } else {
    // ride score
    if (score < 1) return 'Very Poor';
    if (score < 2) return 'Poor';
    if (score < 3) return 'Fair';
    if (score < 4) return 'Good';
    return 'Very Good';
  }
};

const getCategoryColor = (category: string): string => {
  switch (category) {
    case 'Very Poor': return '#ef4444';
    case 'Poor': return '#f97316';
    case 'Fair': return '#eab308';
    case 'Good': return '#22c55e';
    case 'Very Good': return '#15803d';
    default: return '#6b7280';
  }
};

const formatLocationName = (name: string) => {
  if (!name) return name;
  return name.replace(/^\s*\d+\s*[-–—_\s]+\s*/g, '');
};

// Gauge Chart Component
const GaugeChart = ({ score, maxScore, label, scoreType }: { score: number; maxScore: number; label: string; scoreType: ScoreType }) => {
  const category = getScoreCategory(scoreType, score);
  const color = getCategoryColor(category);
  const percentage = (score / maxScore) * 100;
  const angle = (percentage / 100) * 180;
  
  return (
    <View style={styles.gaugeContainer}>
      <Text style={styles.gaugeLabel}>{label}</Text>
      <View style={styles.gaugeWrapper}>
        <Svg width={120} height={70} viewBox="0 0 120 70">
          {/* Background arc */}
          <G>
            <Circle
              cx="60"
              cy="60"
              r="50"
              stroke="#e5e7eb"
              strokeWidth="10"
              fill="none"
              strokeDasharray="157 314"
              rotation="-90"
              origin="60, 60"
            />
            {/* Colored arc */}
            <Circle
              cx="60"
              cy="60"
              r="50"
              stroke={color}
              strokeWidth="10"
              fill="none"
              strokeDasharray={`${(percentage / 100) * 157} 314`}
              rotation="-90"
              origin="60, 60"
              strokeLinecap="round"
            />
          </G>
        </Svg>
        <View style={styles.gaugeTextContainer}>
          <Text style={styles.gaugeScore}>{score.toFixed(1)}</Text>
          <Text style={styles.gaugeCategory}>{category}</Text>
        </View>
      </View>
    </View>
  );
};

// SingleSelect Searchable Modal Component
const SingleSelectSearchModal = ({
  visible,
  onClose,
  title,
  options,
  selectedValue,
  onSelect,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  options: Array<{ label: string; value: string }>;
  selectedValue: string | null;
  onSelect: (value: string) => void;
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (visible) setQuery('');
  }, [visible]);

  const filtered = useMemo(() => {
    if (!query.trim()) return options;
    const q = query.toLowerCase();
    return options.filter(opt => opt.label.toLowerCase().includes(q));
  }, [options, query]);

  const handleSelect = (value: string) => {
    onSelect(value);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={onClose} />
        <View style={styles.singleSelectModalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{title}</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>

          <TextInput
            style={styles.searchInput}
            placeholder="Type to search..."
            placeholderTextColor="#9ca3af"
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
            autoCapitalize="characters"
          />

          <ScrollView
            style={styles.optionsList}
            keyboardShouldPersistTaps="handled"
          >
            {filtered.map(option => (
              <TouchableOpacity
                key={option.value}
                style={[
                  styles.singleOptionItem,
                  selectedValue === option.value && styles.singleOptionItemSelected,
                ]}
                onPress={() => handleSelect(option.value)}
              >
                <Text
                  style={[
                    styles.optionText,
                    selectedValue === option.value && styles.singleOptionTextSelected,
                  ]}
                >
                  {option.label}
                </Text>
                {selectedValue === option.value && (
                  <Ionicons name="checkmark" size={18} color="#2563eb" />
                )}
              </TouchableOpacity>
            ))}
            {filtered.length === 0 && (
              <Text style={styles.noResultsText}>No results found</Text>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

// MultiSelect Modal Component
const MultiSelectModal = ({
  visible,
  onClose,
  title,
  options,
  selectedValues,
  onSelect,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  options: Array<{ label: string; value: string }>;
  selectedValues: string[];
  onSelect: (values: string[]) => void;
}) => {
  const [tempSelected, setTempSelected] = useState<string[]>(selectedValues);

  useEffect(() => {
    setTempSelected(selectedValues);
  }, [selectedValues]);

  const toggleItem = (value: string) => {
    setTempSelected(prev =>
      prev.includes(value) ? prev.filter(v => v !== value) : [...prev, value]
    );
  };

  const toggleAll = () => {
    if (tempSelected.length === options.length) {
      setTempSelected([]);
    } else {
      setTempSelected(options.map(opt => opt.value));
    }
  };

  const handleApply = () => {
    onSelect(tempSelected);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{title}</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.selectAllButton} onPress={toggleAll}>
            <View style={styles.checkbox}>
              {tempSelected.length === options.length && (
                <Ionicons name="checkmark" size={16} color="#fff" />
              )}
            </View>
            <Text style={styles.selectAllText}>Select All</Text>
          </TouchableOpacity>

          <ScrollView style={styles.optionsList}>
            {options.map(option => (
              <TouchableOpacity
                key={option.value}
                style={styles.optionItem}
                onPress={() => toggleItem(option.value)}
              >
                <View style={styles.checkbox}>
                  {tempSelected.includes(option.value) && (
                    <Ionicons name="checkmark" size={16} color="#fff" />
                  )}
                </View>
                <Text style={styles.optionText}>{option.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <View style={styles.modalFooter}>
            <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.applyButton} onPress={handleApply}>
              <Text style={styles.applyButtonText}>Apply</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export default function ConditionAnalysisScreen() {
  const authedFetch = useAuthedFetch();

  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);
  const [filterExpanded, setFilterExpanded] = useState(false);
  const [showCRCP, setShowCRCP] = useState(true);

  // API data
  const [highwayOptions, setHighwayOptions] = useState<HighwayOption[]>([]);
  const [countyOptions, setCountyOptions] = useState<CountyOption[]>([]);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [scores, setScores] = useState<YearlyData[]>([]);

  // Filter states
  const [selectedHighway, setSelectedHighway] = useState<HighwayOption | null>(null);
  const [selectedCounty, setSelectedCounty] = useState<CountyOption | null>(null);
  const [selectedBeginRM, setSelectedBeginRM] = useState<string[]>([]);
  const [selectedBeginDisp, setSelectedBeginDisp] = useState<string[]>([]);
  const [selectedEndRM, setSelectedEndRM] = useState<string[]>([]);
  const [selectedEndDisp, setSelectedEndDisp] = useState<string[]>([]);

  // Modal states
  const [showHighwayModal, setShowHighwayModal] = useState(false);
  const [showCountyModal, setShowCountyModal] = useState(false);
  const [showBeginRMModal, setShowBeginRMModal] = useState(false);
  const [showBeginDispModal, setShowBeginDispModal] = useState(false);
  const [showEndRMModal, setShowEndRMModal] = useState(false);
  const [showEndDispModal, setShowEndDispModal] = useState(false);

  // 1. Load highways on mount
  useEffect(() => {
    authedFetch(`${API_BASE}/db/pmis/highways-roadbeds?resource_id=${RESOURCE_ID}`)
      .then(r => r.json())
      .then((json: any) => {
        const raw = json?.data ?? json;
        const rows: any[] = Array.isArray(raw) ? raw : [];
        setHighwayOptions(rows.map(r => ({
          value: `${r.intHighwayId}|${r.intRoadbedId}`,
          label: `${r.strHighway}-${r.strRoadbed}`,
          highwayId: r.intHighwayId,
          roadbedId: r.intRoadbedId,
        })));
      })
      .catch(console.error)
      .finally(() => setLoading(false));

    // Load global scores (no segment filter)
    fetchScores([]);
  }, []);

  // 2. Load counties when highway changes
  useEffect(() => {
    if (!selectedHighway) {
      setCountyOptions([]);
      setSegments([]);
      setSelectedCounty(null);
      setSelectedBeginRM([]);
      setSelectedBeginDisp([]);
      setSelectedEndRM([]);
      setSelectedEndDisp([]);
      return;
    }
    authedFetch(
      `${API_BASE}/db/pmis/counties-by-roadbed?highway_id=${selectedHighway.highwayId}&roadbed_id=${selectedHighway.roadbedId}&resource_id=${RESOURCE_ID}`
    )
      .then(r => r.json())
      .then((json: any) => {
        const raw = json?.data ?? json;
        const rows: any[] = Array.isArray(raw) ? raw : [];
        const opts = rows.map(c => ({ value: c.intCountyId, label: c.strCounty }));
        setCountyOptions(opts);
        // auto-select first county
        if (opts.length > 0) setSelectedCounty(opts[0]);
      })
      .catch(console.error);
  }, [selectedHighway]);

  // 3. Load segments when highway + county both selected
  useEffect(() => {
    if (!selectedHighway || !selectedCounty) {
      setSegments([]);
      setSelectedBeginRM([]);
      setSelectedBeginDisp([]);
      setSelectedEndRM([]);
      setSelectedEndDisp([]);
      return;
    }
    authedFetch(
      `${API_BASE}/db/pmis/segments/rm-displacement?highway_id=${selectedHighway.highwayId}&roadbed_id=${selectedHighway.roadbedId}&county_id=${selectedCounty.value}&resource_id=${RESOURCE_ID}`
    )
      .then(r => r.json())
      .then((json: any) => {
        const raw = json?.data ?? json;
        const rows: Segment[] = Array.isArray(raw) ? raw : [];
        setSegments(rows);
        setSelectedBeginRM([]);
        setSelectedBeginDisp([]);
        setSelectedEndRM([]);
        setSelectedEndDisp([]);
        // Auto-fetch scores for the selected county (all its segments)
        fetchScores(rows.map(s => s.intSegmentId));
      })
      .catch(console.error);
  }, [selectedHighway, selectedCounty]);

  // Derive filter options from segments (client-side)
  const beginRMOptions = useMemo(() => {
    const map = new Map<string, { value: string; label: string }>();
    segments.forEach(s => {
      const key = `${s.intRMStart}|${s.chrRMStartSuffix ?? ''}`;
      if (!map.has(key)) map.set(key, { value: key, label: `${s.intRMStart}${s.chrRMStartSuffix ?? ''}` });
    });
    return Array.from(map.values()).sort((a, b) => Number(a.value.split('|')[0]) - Number(b.value.split('|')[0]));
  }, [segments]);

  const beginDispOptions = useMemo(() => {
    const beginSet = new Set(selectedBeginRM);
    const filtered = beginSet.size === 0 ? segments : segments.filter(s => beginSet.has(`${s.intRMStart}|${s.chrRMStartSuffix ?? ''}`));
    return [...new Set(filtered.map(s => Number(s.fltDispStart)).filter(Number.isFinite))]
      .sort((a, b) => a - b)
      .map(v => ({ value: String(v), label: String(v) }));
  }, [segments, selectedBeginRM]);

  const endRMOptions = useMemo(() => {
    const beginSet = new Set(selectedBeginRM);
    const dispSet = new Set(selectedBeginDisp.map(Number).filter(Number.isFinite));
    const filtered = segments.filter(s => {
      const bKey = `${s.intRMStart}|${s.chrRMStartSuffix ?? ''}`;
      return (beginSet.size === 0 || beginSet.has(bKey)) && (dispSet.size === 0 || dispSet.has(Number(s.fltDispStart)));
    });
    const map = new Map<string, { value: string; label: string }>();
    filtered.forEach(s => {
      const key = `${s.intRMEnd}|${s.chrRMEndSuffix ?? ''}`;
      if (!map.has(key)) map.set(key, { value: key, label: `${s.intRMEnd}${s.chrRMEndSuffix ?? ''}` });
    });
    return Array.from(map.values()).sort((a, b) => Number(a.value.split('|')[0]) - Number(b.value.split('|')[0]));
  }, [segments, selectedBeginRM, selectedBeginDisp]);

  const endDispOptions = useMemo(() => {
    const beginSet = new Set(selectedBeginRM);
    const dispSet = new Set(selectedBeginDisp.map(Number).filter(Number.isFinite));
    const endSet = new Set(selectedEndRM);
    const filtered = segments.filter(s => {
      const bKey = `${s.intRMStart}|${s.chrRMStartSuffix ?? ''}`;
      const eKey = `${s.intRMEnd}|${s.chrRMEndSuffix ?? ''}`;
      return (
        (beginSet.size === 0 || beginSet.has(bKey)) &&
        (dispSet.size === 0 || dispSet.has(Number(s.fltDispStart))) &&
        (endSet.size === 0 || endSet.has(eKey))
      );
    });
    return [...new Set(filtered.map(s => Number(s.fltDispEnd)).filter(Number.isFinite))]
      .sort((a, b) => a - b)
      .map(v => ({ value: String(v), label: String(v) }));
  }, [segments, selectedBeginRM, selectedBeginDisp, selectedEndRM]);

  // Reset cascading deps
  useEffect(() => { setSelectedBeginRM([]); setSelectedBeginDisp([]); setSelectedEndRM([]); setSelectedEndDisp([]); }, [selectedCounty]);
  useEffect(() => { setSelectedBeginDisp([]); setSelectedEndRM([]); setSelectedEndDisp([]); }, [selectedBeginRM]);
  useEffect(() => { setSelectedEndDisp([]); }, [selectedBeginDisp]);
  useEffect(() => { setSelectedEndDisp([]); }, [selectedEndRM]);

  const fetchScores = useCallback(async (segmentIds: number[]) => {
    setApplying(true);
    try {
      const res = await authedFetch(
        `${API_BASE}/db/pmis/scores_by_year?resource_id=${RESOURCE_ID}`,
        {
          method: 'POST',
          body: JSON.stringify({ segmentIds }),
        }
      );
      const json = await res.json();
      const raw = json?.data ?? json;
      const rows: any[] = Array.isArray(raw) ? raw : [];
      if (!Array.isArray(raw)) console.warn('[condition-analysis] unexpected scores response:', JSON.stringify(json).slice(0, 200));
      const mapped = rows.map(r => ({
        effYear: r.effYear,
        weightedConditionScore: r.weightedConditionScore ?? 0,
        weightedDistressScore: r.weightedDistressScore ?? 0,
        weightedRideScore: r.weightedRideScore ?? 0,
        acpPatches: r.CrcpAsphaltPatchesPerMile ?? 0,
        pccPatches: r.CrcpConcretePatchesPerMile ?? 0,
        spalledCracks: r.CrcpSpalledCracksPerMile ?? 0,
        punchouts: r.CrcpPunchoutsPerMile ?? 0,
        jcpFailedJoints: r.JcpFailedJointsPerMile ?? 0,
        jcpFailures: r.JcpFailuresPerMile ?? 0,
        jcpLongCracks: r.JcpLongitudinalCracksPerMile ?? 0,
        jcpPCCPatches: r.JcpConcretePatchesPerMile ?? 0,
        jcpShatteredSlabs: r.JcpShatteredSlabsPerMile ?? 0,
      }));
      setScores(mapped);

      // Auto-detect CRCP vs JCP from the data so toggle matches the highway type
      const hasCrcp = rows.some(r =>
        (r.CrcpAsphaltPatchesPerMile ?? 0) > 0 ||
        (r.CrcpConcretePatchesPerMile ?? 0) > 0 ||
        (r.CrcpSpalledCracksPerMile ?? 0) > 0 ||
        (r.CrcpPunchoutsPerMile ?? 0) > 0
      );
      const hasJcp = rows.some(r =>
        (r.JcpFailedJointsPerMile ?? 0) > 0 ||
        (r.JcpFailuresPerMile ?? 0) > 0 ||
        (r.JcpLongitudinalCracksPerMile ?? 0) > 0 ||
        (r.JcpConcretePatchesPerMile ?? 0) > 0 ||
        (r.JcpShatteredSlabsPerMile ?? 0) > 0
      );
      if (hasJcp && !hasCrcp) setShowCRCP(false);
      else if (hasCrcp) setShowCRCP(true);
    } catch (err) {
      console.error('Error fetching scores:', err);
    } finally {
      setApplying(false);
    }
  }, []);

  const computedData = scores;

  // Get latest year data
  const latestYearData = useMemo(() => {
    if (!computedData.length) return null;
    return computedData[computedData.length - 1];
  }, [computedData]);

  const applyFilters = useCallback(() => {
    const beginSet = new Set(selectedBeginRM);
    const dispSet = new Set(selectedBeginDisp.map(Number));
    const endSet = new Set(selectedEndRM);
    const endDispSet = new Set(selectedEndDisp.map(Number));

    const filtered = segments.filter(s => {
      const bKey = `${s.intRMStart}|${s.chrRMStartSuffix ?? ''}`;
      const eKey = `${s.intRMEnd}|${s.chrRMEndSuffix ?? ''}`;
      return (
        (beginSet.size === 0 || beginSet.has(bKey)) &&
        (dispSet.size === 0 || dispSet.has(Number(s.fltDispStart))) &&
        (endSet.size === 0 || endSet.has(eKey)) &&
        (endDispSet.size === 0 || endDispSet.has(Number(s.fltDispEnd)))
      );
    });

    fetchScores(filtered.length > 0 ? filtered.map(s => s.intSegmentId) : []);
  }, [segments, selectedBeginRM, selectedBeginDisp, selectedEndRM, selectedEndDisp, fetchScores]);

  const resetFilters = () => {
    setSelectedHighway(null);
    setSelectedCounty(null);
    setSelectedBeginRM([]);
    setSelectedBeginDisp([]);
    setSelectedEndRM([]);
    setSelectedEndDisp([]);
    setSegments([]);
    fetchScores([]);
  };

  // Prepare chart data
  const lineChartData = useMemo(() => {
    if (!computedData.length) return { labels: [], datasets: [] };

    return {
      labels: computedData.map(d => String(d.effYear)),
      datasets: [
        {
          label: 'Condition Score',
          data: computedData.map(d => d.weightedConditionScore),
          color: '#22c55e',
          useRightAxis: false,
        },
        {
          label: 'Distress Score',
          data: computedData.map(d => d.weightedDistressScore),
          color: '#3b82f6',
          useRightAxis: false,
        },
        {
          label: 'Ride Score',
          data: computedData.map(d => d.weightedRideScore),
          color: '#ef4444',
          useRightAxis: true, // Use right Y-axis for ride score
        },
      ],
    };
  }, [computedData]);

  const barChartData = useMemo(() => {
    if (!computedData.length) return { labels: [], datasets: [], yMax: 10 };

    const crcpValues = [
      ...computedData.map(d => d.acpPatches ?? 0),
      ...computedData.map(d => d.pccPatches ?? 0),
      ...computedData.map(d => d.spalledCracks ?? 0),
      ...computedData.map(d => d.punchouts ?? 0),
    ];
    const jcpValues = [
      ...computedData.map(d => d.jcpFailedJoints ?? 0),
      ...computedData.map(d => d.jcpFailures ?? 0),
      ...computedData.map(d => d.jcpLongCracks ?? 0),
      ...computedData.map(d => d.jcpPCCPatches ?? 0),
      ...computedData.map(d => d.jcpShatteredSlabs ?? 0),
    ];
    const activeValues = showCRCP ? crcpValues : jcpValues;
    const dataMax = activeValues.length > 0 ? Math.max(...activeValues) : 0;
    const yMax = dataMax <= 10 ? 10 : dataMax + 2;

    if (showCRCP) {
      return {
        labels: computedData.map(d => String(d.effYear)),
        yMax,
        datasets: [
          { label: 'ACP Patches',    data: computedData.map(d => d.acpPatches ?? 0),   color: '#22c55e' },
          { label: 'PCC Patches',    data: computedData.map(d => d.pccPatches ?? 0),   color: '#3b82f6' },
          { label: 'Spalled Cracks', data: computedData.map(d => d.spalledCracks ?? 0), color: '#f97316' },
          { label: 'Punchouts',      data: computedData.map(d => d.punchouts ?? 0),    color: '#ef4444' },
        ],
      };
    } else {
      return {
        labels: computedData.map(d => String(d.effYear)),
        yMax,
        datasets: [
          { label: 'Failed Joints',       data: computedData.map(d => d.jcpFailedJoints ?? 0), color: '#22c55e' },
          { label: 'Failures',            data: computedData.map(d => d.jcpFailures ?? 0),     color: '#3b82f6' },
          { label: 'Longitudinal Cracks', data: computedData.map(d => d.jcpLongCracks ?? 0),   color: '#f97316' },
          { label: 'PCC Patches',         data: computedData.map(d => d.jcpPCCPatches ?? 0),   color: '#ef4444' },
          { label: 'Shattered Slabs',     data: computedData.map(d => d.jcpShatteredSlabs ?? 0), color: '#6b7280' },
        ],
      };
    }
  }, [computedData, showCRCP]);

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3b82f6" />
          <Text style={styles.loadingText}>Loading data...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView}>
        {/* Collapsible Filter Panel */}
        <View style={styles.filterPanel}>
          <TouchableOpacity
            style={styles.filterHeader}
            onPress={() => setFilterExpanded(!filterExpanded)}
          >
            <View style={styles.filterHeaderContent}>
              <Ionicons name="options-outline" size={20} color="#3b82f6" />
              <Text style={styles.filterHeaderTitle}>Filters</Text>
              {(selectedHighway || selectedCounty) && (
                <View style={styles.filterBadge}>
                  <Text style={styles.filterBadgeText}>Active</Text>
                </View>
              )}
            </View>
            <Ionicons
              name={filterExpanded ? 'chevron-up' : 'chevron-down'}
              size={20}
              color="#666"
            />
          </TouchableOpacity>

          {filterExpanded && (
            <View style={styles.filterContent}>
              {/* Highway */}
              <View style={styles.filterGroup}>
                <Text style={styles.filterLabel}>Highway</Text>
                <TouchableOpacity
                  style={styles.filterButton}
                  onPress={() => setShowHighwayModal(true)}
                >
                  <Text
                    style={[
                      styles.filterButtonText,
                      !selectedHighway && styles.filterButtonPlaceholder,
                    ]}
                  >
                    {selectedHighway?.label || 'Select Highway'}
                  </Text>
                  <Ionicons name="chevron-down" size={20} color="#666" />
                </TouchableOpacity>
              </View>

              {/* County */}
              {selectedHighway && (
                <View style={styles.filterGroup}>
                  <Text style={styles.filterLabel}>County</Text>
                  <TouchableOpacity
                    style={styles.filterButton}
                    onPress={() => setShowCountyModal(true)}
                  >
                    <Text
                      style={[
                        styles.filterButtonText,
                        !selectedCounty && styles.filterButtonPlaceholder,
                      ]}
                    >
                      {selectedCounty ? formatLocationName(selectedCounty.label) : 'Select County'}
                    </Text>
                    <Ionicons name="chevron-down" size={20} color="#666" />
                  </TouchableOpacity>
                </View>
              )}

              {/* Begin RM */}
              <View style={styles.filterGroup}>
                <Text style={styles.filterLabel}>Begin RM</Text>
                <TouchableOpacity
                  style={[styles.filterButton, !selectedHighway && styles.filterButtonDisabled]}
                  onPress={() => selectedHighway && setShowBeginRMModal(true)}
                  disabled={!selectedHighway}
                >
                  <Text
                    style={[
                      styles.filterButtonText,
                      (!selectedHighway || selectedBeginRM.length === 0) &&
                        styles.filterButtonPlaceholder,
                    ]}
                  >
                    {selectedBeginRM.length > 0
                      ? `${selectedBeginRM.length} selected`
                      : selectedHighway
                      ? 'Select Begin RM'
                      : 'Select Highway first'}
                  </Text>
                  <Ionicons name="chevron-down" size={20} color="#666" />
                </TouchableOpacity>
              </View>

              {/* Begin Displacement */}
              <View style={styles.filterGroup}>
                <Text style={styles.filterLabel}>Begin Displacement</Text>
                <TouchableOpacity
                  style={[
                    styles.filterButton,
                    (!selectedHighway || selectedBeginRM.length === 0) &&
                      styles.filterButtonDisabled,
                  ]}
                  onPress={() =>
                    selectedHighway &&
                    selectedBeginRM.length > 0 &&
                    setShowBeginDispModal(true)
                  }
                  disabled={!selectedHighway || selectedBeginRM.length === 0}
                >
                  <Text
                    style={[
                      styles.filterButtonText,
                      (!selectedHighway ||
                        selectedBeginRM.length === 0 ||
                        selectedBeginDisp.length === 0) &&
                        styles.filterButtonPlaceholder,
                    ]}
                  >
                    {selectedBeginDisp.length > 0
                      ? `${selectedBeginDisp.length} selected`
                      : !selectedHighway
                      ? 'Select Highway first'
                      : selectedBeginRM.length === 0
                      ? 'Select Begin RM first'
                      : 'Select Begin Displacement'}
                  </Text>
                  <Ionicons name="chevron-down" size={20} color="#666" />
                </TouchableOpacity>
              </View>

              {/* End RM */}
              <View style={styles.filterGroup}>
                <Text style={styles.filterLabel}>End RM</Text>
                <TouchableOpacity
                  style={[
                    styles.filterButton,
                    (!selectedHighway ||
                      selectedBeginRM.length === 0 ||
                      selectedBeginDisp.length === 0) &&
                      styles.filterButtonDisabled,
                  ]}
                  onPress={() =>
                    selectedHighway &&
                    selectedBeginRM.length > 0 &&
                    selectedBeginDisp.length > 0 &&
                    setShowEndRMModal(true)
                  }
                  disabled={
                    !selectedHighway ||
                    selectedBeginRM.length === 0 ||
                    selectedBeginDisp.length === 0
                  }
                >
                  <Text
                    style={[
                      styles.filterButtonText,
                      (!selectedHighway ||
                        selectedBeginRM.length === 0 ||
                        selectedBeginDisp.length === 0 ||
                        selectedEndRM.length === 0) &&
                        styles.filterButtonPlaceholder,
                    ]}
                  >
                    {selectedEndRM.length > 0
                      ? `${selectedEndRM.length} selected`
                      : !selectedHighway
                      ? 'Select Highway first'
                      : selectedBeginRM.length === 0
                      ? 'Select Begin RM first'
                      : selectedBeginDisp.length === 0
                      ? 'Select Begin Displacement first'
                      : 'Select End RM'}
                  </Text>
                  <Ionicons name="chevron-down" size={20} color="#666" />
                </TouchableOpacity>
              </View>

              {/* End Displacement */}
              <View style={styles.filterGroup}>
                <Text style={styles.filterLabel}>End Displacement</Text>
                <TouchableOpacity
                  style={[
                    styles.filterButton,
                    (!selectedHighway ||
                      selectedBeginRM.length === 0 ||
                      selectedBeginDisp.length === 0 ||
                      selectedEndRM.length === 0) &&
                      styles.filterButtonDisabled,
                  ]}
                  onPress={() =>
                    selectedHighway &&
                    selectedBeginRM.length > 0 &&
                    selectedBeginDisp.length > 0 &&
                    selectedEndRM.length > 0 &&
                    setShowEndDispModal(true)
                  }
                  disabled={
                    !selectedHighway ||
                    selectedBeginRM.length === 0 ||
                    selectedBeginDisp.length === 0 ||
                    selectedEndRM.length === 0
                  }
                >
                  <Text
                    style={[
                      styles.filterButtonText,
                      (!selectedHighway ||
                        selectedBeginRM.length === 0 ||
                        selectedBeginDisp.length === 0 ||
                        selectedEndRM.length === 0 ||
                        selectedEndDisp.length === 0) &&
                        styles.filterButtonPlaceholder,
                    ]}
                  >
                    {selectedEndDisp.length > 0
                      ? `${selectedEndDisp.length} selected`
                      : !selectedHighway
                      ? 'Select Highway first'
                      : selectedBeginRM.length === 0
                      ? 'Select Begin RM first'
                      : selectedBeginDisp.length === 0
                      ? 'Select Begin Displacement first'
                      : selectedEndRM.length === 0
                      ? 'Select End RM first'
                      : 'Select End Displacement'}
                  </Text>
                  <Ionicons name="chevron-down" size={20} color="#666" />
                </TouchableOpacity>
              </View>

              {/* Apply Filters Button */}
              {segments.length > 0 && (
                <TouchableOpacity style={styles.applyFiltersButton} onPress={applyFilters}>
                  <Ionicons name="checkmark-circle-outline" size={18} color="#fff" />
                  <Text style={styles.resetButtonText}>Apply Filters</Text>
                </TouchableOpacity>
              )}

              {/* Reset Button */}
              <TouchableOpacity style={styles.resetButton} onPress={resetFilters}>
                <Ionicons name="refresh-outline" size={18} color="#fff" />
                <Text style={styles.resetButtonText}>Reset Filters</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Applying indicator */}
        {applying && (
          <View style={styles.applyingRow}>
            <ActivityIndicator size="small" color="#3b82f6" />
            <Text style={styles.applyingText}>Updating scores...</Text>
          </View>
        )}

        {/* Summary Section */}
        {latestYearData && (
          <View style={styles.summarySection}>
            <Text style={styles.sectionTitle}>Summary (Year {latestYearData.effYear})</Text>

            {/* Gauge Charts */}
            <View style={styles.gaugesRow}>
              <GaugeChart
                score={latestYearData.weightedConditionScore}
                maxScore={100}
                label="Condition Score"
                scoreType="condition"
              />
              <GaugeChart
                score={latestYearData.weightedDistressScore}
                maxScore={100}
                label="Distress Score"
                scoreType="distress"
              />
              <GaugeChart
                score={latestYearData.weightedRideScore}
                maxScore={5}
                label="Ride Score"
                scoreType="ride"
              />
            </View>

            {/* CRCP/JCP Toggle */}
            <View style={styles.toggleContainer}>
              <Text style={styles.toggleLabel}>Pavement Type:</Text>
              <View style={styles.toggleButtons}>
                <TouchableOpacity
                  style={[styles.toggleButton, showCRCP && styles.toggleButtonActive]}
                  onPress={() => setShowCRCP(true)}
                >
                  <Text
                    style={[styles.toggleButtonText, showCRCP && styles.toggleButtonTextActive]}
                  >
                    CRCP
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.toggleButton, !showCRCP && styles.toggleButtonActive]}
                  onPress={() => setShowCRCP(false)}
                >
                  <Text
                    style={[styles.toggleButtonText, !showCRCP && styles.toggleButtonTextActive]}
                  >
                    JCP
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Distress Metrics */}
            <View style={styles.distressGrid}>
              {showCRCP ? (
                <>
                  <View style={styles.distressCard}>
                    <Text style={styles.distressLabel}>ACP Patches</Text>
                    <Text style={styles.distressValue}>
                      {(latestYearData.acpPatches ?? 0).toFixed(2)}
                    </Text>
                    <Text style={styles.distressUnit}>per mile</Text>
                  </View>
                  <View style={styles.distressCard}>
                    <Text style={styles.distressLabel}>PCC Patches</Text>
                    <Text style={styles.distressValue}>
                      {(latestYearData.pccPatches ?? 0).toFixed(2)}
                    </Text>
                    <Text style={styles.distressUnit}>per mile</Text>
                  </View>
                  <View style={styles.distressCard}>
                    <Text style={styles.distressLabel}>Spalled Cracks</Text>
                    <Text style={styles.distressValue}>
                      {(latestYearData.spalledCracks ?? 0).toFixed(2)}
                    </Text>
                    <Text style={styles.distressUnit}>per mile</Text>
                  </View>
                  <View style={styles.distressCard}>
                    <Text style={styles.distressLabel}>Punchouts</Text>
                    <Text style={styles.distressValue}>
                      {(latestYearData.punchouts ?? 0).toFixed(2)}
                    </Text>
                    <Text style={styles.distressUnit}>per mile</Text>
                  </View>
                </>
              ) : (
                <>
                  <View style={styles.distressCard}>
                    <Text style={styles.distressLabel}>Failed Joints</Text>
                    <Text style={styles.distressValue}>
                      {(latestYearData.jcpFailedJoints ?? 0).toFixed(2)}
                    </Text>
                    <Text style={styles.distressUnit}>per mile</Text>
                  </View>
                  <View style={styles.distressCard}>
                    <Text style={styles.distressLabel}>Failures</Text>
                    <Text style={styles.distressValue}>
                      {(latestYearData.jcpFailures ?? 0).toFixed(2)}
                    </Text>
                    <Text style={styles.distressUnit}>per mile</Text>
                  </View>
                  <View style={styles.distressCard}>
                    <Text style={styles.distressLabel}>Long Cracks</Text>
                    <Text style={styles.distressValue}>
                      {(latestYearData.jcpLongCracks ?? 0).toFixed(2)}
                    </Text>
                    <Text style={styles.distressUnit}>per mile</Text>
                  </View>
                  <View style={styles.distressCard}>
                    <Text style={styles.distressLabel}>PCC Patches</Text>
                    <Text style={styles.distressValue}>
                      {(latestYearData.jcpPCCPatches ?? 0).toFixed(2)}
                    </Text>
                    <Text style={styles.distressUnit}>per mile</Text>
                  </View>
                  <View style={styles.distressCard}>
                    <Text style={styles.distressLabel}>Shattered Slabs</Text>
                    <Text style={styles.distressValue}>
                      {(latestYearData.jcpShatteredSlabs ?? 0).toFixed(2)}
                    </Text>
                    <Text style={styles.distressUnit}>per mile</Text>
                  </View>
                </>
              )}
            </View>
          </View>
        )}

        {/* Charts Section */}
        {computedData.length > 0 && (
          <>
            {/* Line Chart - Evaluation Scores */}
            <View style={styles.chartSection}>
              <Text style={styles.sectionTitle}>Evaluation Scores</Text>
              <Text style={styles.chartSubtitle}>All scores are weighted by segment length.</Text>
              <View style={styles.chartContainer}>
                <DualAxisLineChart
                  datasets={lineChartData.datasets}
                  labels={lineChartData.labels}
                  height={340}
                  leftAxisTitle="Distress & Condition Score"
                  rightAxisTitle="Ride Score"
                  xAxisTitle="Year"
                  leftAxisMax={100}
                  rightAxisMax={5}
                />
              </View>
            </View>

            {/* Bar Chart - Distresses Over Time */}
            <View style={styles.chartSection}>
              <Text style={styles.sectionTitle}>Distresses Over Time</Text>
              <Text style={styles.chartSubtitle}>
                Switch between CRCP and JCP distress data using the toggle buttons above.
              </Text>
              <View style={styles.chartContainer}>
                <GroupedBarChart
                  datasets={barChartData.datasets}
                  labels={barChartData.labels}
                  height={280}
                  yAxisTitle={`${showCRCP ? 'CRCP' : 'JCP'} Distresses per Mile`}
                  xAxisTitle="Year"
                  yMax={barChartData.yMax}
                />
              </View>
            </View>
          </>
        )}
      </ScrollView>

      {/* Modals */}
      <SingleSelectSearchModal
        visible={showHighwayModal}
        onClose={() => setShowHighwayModal(false)}
        title="Select Highway"
        options={highwayOptions}
        selectedValue={selectedHighway?.value ?? null}
        onSelect={value => {
          const opt = highwayOptions.find(h => h.value === value) ?? null;
          setSelectedHighway(opt);
        }}
      />

      <SingleSelectSearchModal
        visible={showCountyModal}
        onClose={() => setShowCountyModal(false)}
        title="Select County"
        options={countyOptions.map(c => ({ value: String(c.value), label: c.label }))}
        selectedValue={selectedCounty ? String(selectedCounty.value) : null}
        onSelect={value => {
          const opt = countyOptions.find(c => String(c.value) === value) ?? null;
          setSelectedCounty(opt);
        }}
      />

      <MultiSelectModal
        visible={showBeginRMModal}
        onClose={() => setShowBeginRMModal(false)}
        title="Select Begin RM"
        options={beginRMOptions}
        selectedValues={selectedBeginRM}
        onSelect={setSelectedBeginRM}
      />

      <MultiSelectModal
        visible={showBeginDispModal}
        onClose={() => setShowBeginDispModal(false)}
        title="Select Begin Displacement"
        options={beginDispOptions}
        selectedValues={selectedBeginDisp}
        onSelect={setSelectedBeginDisp}
      />

      <MultiSelectModal
        visible={showEndRMModal}
        onClose={() => setShowEndRMModal(false)}
        title="Select End RM"
        options={endRMOptions}
        selectedValues={selectedEndRM}
        onSelect={setSelectedEndRM}
      />

      <MultiSelectModal
        visible={showEndDispModal}
        onClose={() => setShowEndDispModal(false)}
        title="Select End Displacement"
        options={endDispOptions}
        selectedValues={selectedEndDisp}
        onSelect={setSelectedEndDisp}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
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
    fontSize: 16,
    color: '#666',
  },
  filterPanel: {
    backgroundColor: '#fff',
    margin: 12,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  filterHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  filterHeaderContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  filterHeaderTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  filterBadge: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  filterBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
  },
  filterContent: {
    padding: 16,
    paddingTop: 0,
    gap: 12,
  },
  filterGroup: {
    gap: 6,
  },
  filterLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
  },
  filterButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#f9fafb',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  filterButtonDisabled: {
    opacity: 0.5,
  },
  filterButtonText: {
    fontSize: 14,
    color: '#333',
  },
  filterButtonPlaceholder: {
    color: '#999',
  },
  resetButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#6b7280',
    padding: 12,
    borderRadius: 8,
    marginTop: 4,
    gap: 6,
  },
  applyFiltersButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#3b82f6',
    padding: 12,
    borderRadius: 8,
    marginTop: 4,
    gap: 6,
  },
  applyingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    gap: 8,
  },
  applyingText: {
    fontSize: 13,
    color: '#3b82f6',
  },
  resetButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  summarySection: {
    backgroundColor: '#fff',
    margin: 12,
    marginTop: 0,
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  chartSubtitle: {
    fontSize: 12,
    color: '#6b7280',
    marginBottom: 12,
  },
  gaugesRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 20,
  },
  gaugeContainer: {
    alignItems: 'center',
  },
  gaugeLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 8,
    textAlign: 'center',
  },
  gaugeWrapper: {
    position: 'relative',
  },
  gaugeTextContainer: {
    position: 'absolute',
    top: 35,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  gaugeScore: {
    fontSize: 18,
    fontWeight: '700',
    color: '#333',
  },
  gaugeCategory: {
    fontSize: 10,
    color: '#666',
    marginTop: 2,
  },
  toggleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    gap: 12,
  },
  toggleLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
  },
  toggleButtons: {
    flexDirection: 'row',
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  toggleButton: {
    paddingVertical: 8,
    paddingHorizontal: 20,
    backgroundColor: '#fff',
  },
  toggleButtonActive: {
    backgroundColor: '#3b82f6',
  },
  toggleButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
  },
  toggleButtonTextActive: {
    color: '#fff',
  },
  distressGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  distressCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#f9fafb',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  distressLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
    textAlign: 'center',
  },
  distressValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#333',
  },
  distressUnit: {
    fontSize: 10,
    color: '#999',
    marginTop: 2,
  },
  chartSection: {
    backgroundColor: '#fff',
    margin: 12,
    marginTop: 0,
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  chartContainer: {
    alignItems: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  selectAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  selectAllText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
  },
  optionsList: {
    maxHeight: 400,
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#3b82f6',
    backgroundColor: '#3b82f6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  optionText: {
    fontSize: 14,
    color: '#333',
  },
  modalFooter: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  cancelButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#f3f4f6',
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
  },
  applyButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#3b82f6',
    alignItems: 'center',
  },
  applyButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  searchInput: {
    margin: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    backgroundColor: '#f9fafb',
    fontSize: 14,
    color: '#333',
  },
  singleOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  singleOptionItemSelected: {
    backgroundColor: '#eff6ff',
  },
  singleOptionTextSelected: {
    color: '#2563eb',
    fontWeight: '600',
  },
  noResultsText: {
    textAlign: 'center',
    padding: 24,
    color: '#9ca3af',
    fontSize: 14,
  },
  modalBackdrop: {
    flex: 1,
  },
  singleSelectModalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '70%',
  },
});
