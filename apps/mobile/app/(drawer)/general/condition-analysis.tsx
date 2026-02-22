import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Papa from 'papaparse';
import { Svg, Circle, G, Text as SvgText } from 'react-native-svg';
import GroupedBarChart from '@/components/GroupedBarChart';
import DualAxisLineChart from '@/components/DualAxisLineChart';

interface PMISData {
  TX_SIGNED_HIGHWAY_RDBD_ID: string;
  COUNTY: string;
  TX_BEG_REF_MARKER_NBR: string;
  TX_BEG_REF_MRKR_DISP: string;
  TX_END_REF_MARKER_NBR: string;
  TX_END_REF_MARKER_DISP: string;
  EFF_YEAR: number;
  TX_LENGTH: number;
  TX_CONDITION_SCORE: number;
  TX_DISTRESS_SCORE: number;
  TX_RIDE_SCORE: number;
  TX_CRCP_ACP_PATCHES_QTY: number;
  TX_CRCP_PCC_PATCHES_QTY: number;
  TX_CRCP_SPALLED_CRACKS_QTY: number;
  TX_CRCP_PUNCHOUT_QTY: number;
  TX_JCP_FAILED_JNTS_CRACKS_QTY: number;
  TX_JCP_FAILURES_QTY: number;
  TX_JCP_LONGITUDE_CRACKS_QTY: number;
  TX_JCP_PCC_PATCHES_QTY: number;
  TX_JCP_SHATTERED_SLABS_QTY: number;
  BROAD_PAV_TYPE: string;
  DETAILED_PAV_TYPE: string;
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
  const [data, setData] = useState<PMISData[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterExpanded, setFilterExpanded] = useState(false);
  const [showCRCP, setShowCRCP] = useState(true);

  // Filter states
  const [selectedHighway, setSelectedHighway] = useState<string | null>(null);
  const [selectedCounty, setSelectedCounty] = useState<string>('');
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

  // Fetch and parse CSV data
  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await fetch(
          'https://idatavisualizationlab.github.io/RPDBv3.7/files/PMIS_merged.csv'
        );
        const csvText = await response.text();

        Papa.parse<PMISData>(csvText, {
          header: true,
          skipEmptyLines: true,
          dynamicTyping: true,
          complete: (results) => {
            setData(results.data as PMISData[]);
            setLoading(false);
          },
        });
      } catch (error) {
        console.error('Error fetching data:', error);
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  // Filter options with cascading dependencies
  const highwayOptions = useMemo(() => {
    const highways = [...new Set(data.map(item => String(item.TX_SIGNED_HIGHWAY_RDBD_ID)))];
    return highways.sort().map(h => ({ value: h, label: h }));
  }, [data]);

  const countyOptions = useMemo(() => {
    if (!selectedHighway) return [];
    const counties = [
      ...new Set(
        data
          .filter(item => String(item.TX_SIGNED_HIGHWAY_RDBD_ID) === selectedHighway)
          .map(item => item.COUNTY)
          .filter(Boolean)
      ),
    ];
    return counties.map(c => ({ value: c, label: formatLocationName(c) }));
  }, [data, selectedHighway]);

  const beginRMOptions = useMemo(() => {
    let filtered = selectedHighway
      ? data.filter(item => String(item.TX_SIGNED_HIGHWAY_RDBD_ID) === selectedHighway)
      : [];
    if (selectedCounty) {
      filtered = filtered.filter(item => item.COUNTY === selectedCounty);
    }
    return [...new Set(filtered.map(item => String(item.TX_BEG_REF_MARKER_NBR)))]
      .sort((a, b) => Number(a) - Number(b))
      .map(rm => ({ value: rm, label: rm }));
  }, [data, selectedHighway, selectedCounty]);

  const beginDispOptions = useMemo(() => {
    let filtered = data.filter(item => {
      const matchesHighway = !selectedHighway || String(item.TX_SIGNED_HIGHWAY_RDBD_ID) === selectedHighway;
      const matchesCounty = !selectedCounty || item.COUNTY === selectedCounty;
      const matchesBeginRM = selectedBeginRM.length === 0 || selectedBeginRM.includes(String(item.TX_BEG_REF_MARKER_NBR));
      return matchesHighway && matchesCounty && matchesBeginRM;
    });

    return [
      ...new Set(
        filtered
          .map(item => {
            const disp = item.TX_BEG_REF_MRKR_DISP;
            return disp !== null && disp !== undefined ? String(disp).trim() : null;
          })
          .filter(Boolean)
      ),
    ]
      .sort((a, b) => Number(a) - Number(b))
      .map(d => ({ value: d!, label: d! }));
  }, [data, selectedHighway, selectedCounty, selectedBeginRM]);

  const endRMOptions = useMemo(() => {
    const filtered = data.filter(item => {
      const matchesHighway = String(item.TX_SIGNED_HIGHWAY_RDBD_ID) === selectedHighway;
      const matchesCounty = !selectedCounty || item.COUNTY === selectedCounty;
      const matchesBeginRM = selectedBeginRM.includes(String(item.TX_BEG_REF_MARKER_NBR));
      const matchesBeginDisp = selectedBeginDisp.includes(String(item.TX_BEG_REF_MRKR_DISP));
      return matchesHighway && matchesCounty && matchesBeginRM && matchesBeginDisp;
    });

    return [...new Set(filtered.map(item => String(item.TX_END_REF_MARKER_NBR)))]
      .sort((a, b) => Number(a) - Number(b))
      .map(rm => ({ value: rm, label: rm }));
  }, [data, selectedHighway, selectedCounty, selectedBeginRM, selectedBeginDisp]);

  const endDispOptions = useMemo(() => {
    const filtered = data.filter(item => {
      const matchesHighway = !selectedHighway || String(item.TX_SIGNED_HIGHWAY_RDBD_ID) === selectedHighway;
      const matchesCounty = !selectedCounty || item.COUNTY === selectedCounty;
      const matchesBeginRM = selectedBeginRM.length === 0 || selectedBeginRM.includes(String(item.TX_BEG_REF_MARKER_NBR));
      const matchesEndRM = selectedEndRM.length === 0 || selectedEndRM.includes(String(item.TX_END_REF_MARKER_NBR));
      const matchesBeginDisp = selectedBeginDisp.length === 0 || selectedBeginDisp.includes(String(item.TX_BEG_REF_MRKR_DISP));
      return matchesHighway && matchesCounty && matchesBeginRM && matchesEndRM && matchesBeginDisp;
    });

    return [
      ...new Set(
        filtered
          .map(item => {
            const disp = item.TX_END_REF_MARKER_DISP;
            return disp !== null && disp !== undefined ? String(disp).trim() : null;
          })
          .filter(Boolean)
      ),
    ]
      .sort((a, b) => Number(a) - Number(b))
      .map(d => ({ value: d!, label: d! }));
  }, [data, selectedHighway, selectedCounty, selectedBeginRM, selectedEndRM, selectedBeginDisp]);

  // Reset dependent filters when parent changes
  useEffect(() => {
    if (selectedHighway) {
      setSelectedBeginRM([]);
      setSelectedBeginDisp([]);
      setSelectedEndRM([]);
      setSelectedEndDisp([]);
      // Auto-select first county
      if (countyOptions.length > 0) {
        setSelectedCounty(countyOptions[0].value);
      }
    }
  }, [selectedHighway, countyOptions]);

  useEffect(() => {
    if (selectedCounty) {
      setSelectedBeginRM([]);
      setSelectedBeginDisp([]);
      setSelectedEndRM([]);
      setSelectedEndDisp([]);
    }
  }, [selectedCounty]);

  useEffect(() => {
    if (selectedBeginRM.length > 0) {
      setSelectedEndRM([]);
      setSelectedBeginDisp([]);
      setSelectedEndDisp([]);
    }
  }, [selectedBeginRM]);

  useEffect(() => {
    if (selectedBeginDisp.length > 0) {
      setSelectedEndDisp([]);
    }
  }, [selectedBeginDisp]);

  useEffect(() => {
    if (selectedEndRM.length > 0) {
      setSelectedEndDisp([]);
    }
  }, [selectedEndRM]);

  // Filter data based on selections
  const filteredData = useMemo(() => {
    return data.filter(item => {
      return (
        (!selectedHighway || String(item.TX_SIGNED_HIGHWAY_RDBD_ID) === selectedHighway) &&
        (!selectedCounty || item.COUNTY === selectedCounty) &&
        (!selectedBeginRM.length || selectedBeginRM.includes(String(item.TX_BEG_REF_MARKER_NBR))) &&
        (!selectedBeginDisp.length || selectedBeginDisp.includes(String(item.TX_BEG_REF_MRKR_DISP))) &&
        (!selectedEndRM.length || selectedEndRM.includes(String(item.TX_END_REF_MARKER_NBR))) &&
        (!selectedEndDisp.length || selectedEndDisp.includes(String(item.TX_END_REF_MARKER_DISP)))
      );
    });
  }, [data, selectedHighway, selectedCounty, selectedBeginRM, selectedBeginDisp, selectedEndRM, selectedEndDisp]);

  // Compute weighted scores by year
  const computedData = useMemo(() => {
    if (!filteredData.length) return [];

    const isInitialLoad =
      !selectedHighway &&
      !selectedBeginRM.length &&
      !selectedEndRM.length &&
      !selectedBeginDisp.length &&
      !selectedEndDisp.length;

    // Separate data by pavement type FIRST (matching web version)
    const crcpData = filteredData.filter(d => 
      (typeof d.DETAILED_PAV_TYPE === 'string' && d.DETAILED_PAV_TYPE.includes('CRCP')) ||
      (typeof d.DETAILED_PAV_TYPE === 'number' && d.DETAILED_PAV_TYPE === 1)
    );
    
    const jcpData = filteredData.filter(d => 
      (typeof d.DETAILED_PAV_TYPE === 'string' && (d.DETAILED_PAV_TYPE.includes('JRCP') || d.DETAILED_PAV_TYPE.includes('JPCP'))) ||
      (typeof d.DETAILED_PAV_TYPE === 'number' && d.DETAILED_PAV_TYPE >= 2 && d.DETAILED_PAV_TYPE <= 3)
    );

    // Group by year for each pavement type
    const groupedByYear: { [year: number]: PMISData[] } = {};
    const crcpGroupedByYear: { [year: number]: PMISData[] } = {};
    const jcpGroupedByYear: { [year: number]: PMISData[] } = {};
    
    filteredData.forEach(item => {
      const year = item.EFF_YEAR;
      if (!groupedByYear[year]) groupedByYear[year] = [];
      groupedByYear[year].push(item);
    });

    crcpData.forEach(item => {
      const year = item.EFF_YEAR;
      if (!crcpGroupedByYear[year]) crcpGroupedByYear[year] = [];
      crcpGroupedByYear[year].push(item);
    });

    jcpData.forEach(item => {
      const year = item.EFF_YEAR;
      if (!jcpGroupedByYear[year]) jcpGroupedByYear[year] = [];
      jcpGroupedByYear[year].push(item);
    });

    // Compute general scores
    const generalScores = Object.entries(groupedByYear).map(([year, groupData]) => {
      const totalLength = groupData.reduce((sum, d) => sum + (d.TX_LENGTH || 0), 0);
      if (!totalLength) return null;

      const weightedConditionScore =
        groupData.reduce((sum, d) => sum + (d.TX_CONDITION_SCORE || 0) * (d.TX_LENGTH || 0), 0) / totalLength;
      const weightedDistressScore =
        groupData.reduce((sum, d) => sum + (d.TX_DISTRESS_SCORE || 0) * (d.TX_LENGTH || 0), 0) / totalLength;
      const weightedRideScore =
        groupData.reduce((sum, d) => sum + (d.TX_RIDE_SCORE || 0) * (d.TX_LENGTH || 0), 0) / totalLength;

      return {
        effYear: Number(year),
        weightedConditionScore,
        weightedDistressScore,
        weightedRideScore,
      };
    }).filter(Boolean);

    // Compute CRCP scores
    const crcpScores = Object.entries(crcpGroupedByYear).map(([year, groupData]) => {
      const totalLength = groupData.reduce((sum, d) => sum + (d.TX_LENGTH || 0), 0);
      if (!totalLength) return null;

      const totalACPPatches = groupData.reduce((sum, d) => sum + (d.TX_CRCP_ACP_PATCHES_QTY || 0), 0);
      const totalPCCPatches = groupData.reduce((sum, d) => sum + (d.TX_CRCP_PCC_PATCHES_QTY || 0), 0);
      const totalSpalledCracks = groupData.reduce((sum, d) => sum + (d.TX_CRCP_SPALLED_CRACKS_QTY || 0), 0);
      const totalPunchouts = groupData.reduce((sum, d) => sum + (d.TX_CRCP_PUNCHOUT_QTY || 0), 0);

      return {
        effYear: Number(year),
        ...(isInitialLoad ? {
          acpPatches: totalACPPatches / totalLength,
          pccPatches: totalPCCPatches / totalLength,
          spalledCracks: totalSpalledCracks / totalLength,
          punchouts: totalPunchouts / totalLength,
        } : {
          acpPatches: groupData.length > 0 ? (groupData[0].TX_CRCP_ACP_PATCHES_QTY || 0) : 0,
          pccPatches: groupData.length > 0 ? (groupData[0].TX_CRCP_PCC_PATCHES_QTY || 0) : 0,
          spalledCracks: groupData.length > 0 ? (groupData[0].TX_CRCP_SPALLED_CRACKS_QTY || 0) : 0,
          punchouts: groupData.length > 0 ? (groupData[0].TX_CRCP_PUNCHOUT_QTY || 0) : 0,
        }),
      };
    }).filter(Boolean);

    // Compute JCP scores
    const jcpScores = Object.entries(jcpGroupedByYear).map(([year, groupData]) => {
      const totalLength = groupData.reduce((sum, d) => sum + (d.TX_LENGTH || 0), 0);
      if (!totalLength) return null;

      const totalJCPFailedJoints = groupData.reduce((sum, d) => sum + (d.TX_JCP_FAILED_JNTS_CRACKS_QTY || 0), 0);
      const totalJCPFailures = groupData.reduce((sum, d) => sum + (d.TX_JCP_FAILURES_QTY || 0), 0);
      const totalJCPLongCracks = groupData.reduce((sum, d) => sum + (d.TX_JCP_LONGITUDE_CRACKS_QTY || 0), 0);
      const totalJCPPCCPatches = groupData.reduce((sum, d) => sum + (d.TX_JCP_PCC_PATCHES_QTY || 0), 0);
      const totalJCPShatteredSlabs = groupData.reduce((sum, d) => sum + (d.TX_JCP_SHATTERED_SLABS_QTY || 0), 0);

      return {
        effYear: Number(year),
        ...(isInitialLoad ? {
          jcpFailedJoints: totalJCPFailedJoints / totalLength,
          jcpFailures: totalJCPFailures / totalLength,
          jcpLongCracks: totalJCPLongCracks / totalLength,
          jcpPCCPatches: totalJCPPCCPatches / totalLength,
          jcpShatteredSlabs: totalJCPShatteredSlabs / totalLength,
        } : {
          jcpFailedJoints: (() => {
            const jcpRow = groupData.find(row => 
              row.BROAD_PAV_TYPE?.includes('JCP') || row.TX_JCP_FAILED_JNTS_CRACKS_QTY !== null
            ) || groupData[0];
            return jcpRow.TX_JCP_FAILED_JNTS_CRACKS_QTY || 0;
          })(),
          jcpFailures: (() => {
            const jcpRow = groupData.find(row => 
              row.BROAD_PAV_TYPE?.includes('JCP') || row.TX_JCP_FAILURES_QTY !== null
            ) || groupData[0];
            return jcpRow.TX_JCP_FAILURES_QTY || 0;
          })(),
          jcpLongCracks: (() => {
            const jcpRow = groupData.find(row => 
              row.BROAD_PAV_TYPE?.includes('JCP') || row.TX_JCP_LONGITUDE_CRACKS_QTY !== null
            ) || groupData[0];
            return jcpRow.TX_JCP_LONGITUDE_CRACKS_QTY || 0;
          })(),
          jcpPCCPatches: (() => {
            const jcpRow = groupData.find(row => 
              row.BROAD_PAV_TYPE?.includes('JCP') || row.TX_JCP_PCC_PATCHES_QTY !== null
            ) || groupData[0];
            return jcpRow.TX_JCP_PCC_PATCHES_QTY || 0;
          })(),
          jcpShatteredSlabs: (() => {
            const jcpRow = groupData.find(row => 
              row.BROAD_PAV_TYPE?.includes('JCP') || row.TX_JCP_SHATTERED_SLABS_QTY !== null
            ) || groupData[0];
            return jcpRow.TX_JCP_SHATTERED_SLABS_QTY || 0;
          })(),
        }),
      };
    }).filter(Boolean);

    // Merge all scores by year
    return generalScores.map(generalScore => {
      const crcpScore = crcpScores.find(score => score?.effYear === generalScore?.effYear);
      const jcpScore = jcpScores.find(score => score?.effYear === generalScore?.effYear);
      
      return {
        ...generalScore,
        ...(crcpScore || {}),
        ...(jcpScore || {}),
      };
    }).sort((a, b) => (a?.effYear || 0) - (b?.effYear || 0)) as YearlyData[];
  }, [filteredData, selectedHighway, selectedBeginRM, selectedEndRM, selectedBeginDisp, selectedEndDisp]);

  // Get latest year data
  const latestYearData = useMemo(() => {
    if (!computedData.length) return null;
    return computedData[computedData.length - 1];
  }, [computedData]);

  const resetFilters = () => {
    setSelectedHighway(null);
    setSelectedCounty('');
    setSelectedBeginRM([]);
    setSelectedBeginDisp([]);
    setSelectedEndRM([]);
    setSelectedEndDisp([]);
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
    if (!computedData.length) return { labels: [], datasets: [] };

    if (showCRCP) {
      return {
        labels: computedData.map(d => String(d.effYear)),
        datasets: [
          {
            label: 'ACP Patches',
            data: computedData.map(d => d.acpPatches ?? 0),
            color: '#eab308',
          },
          {
            label: 'PCC Patches',
            data: computedData.map(d => d.pccPatches ?? 0),
            color: '#f97316',
          },
          {
            label: 'Spalled Cracks',
            data: computedData.map(d => d.spalledCracks ?? 0),
            color: '#8b5cf6',
          },
          {
            label: 'Punchouts',
            data: computedData.map(d => d.punchouts ?? 0),
            color: '#ef4444',
          },
        ],
      };
    } else {
      return {
        labels: computedData.map(d => String(d.effYear)),
        datasets: [
          {
            label: 'Failed Joints',
            data: computedData.map(d => d.jcpFailedJoints ?? 0),
            color: '#eab308',
          },
          {
            label: 'Failures',
            data: computedData.map(d => d.jcpFailures ?? 0),
            color: '#f97316',
          },
          {
            label: 'Long Cracks',
            data: computedData.map(d => d.jcpLongCracks ?? 0),
            color: '#8b5cf6',
          },
          {
            label: 'PCC Patches',
            data: computedData.map(d => d.jcpPCCPatches ?? 0),
            color: '#ef4444',
          },
          {
            label: 'Shattered Slabs',
            data: computedData.map(d => d.jcpShatteredSlabs ?? 0),
            color: '#06b6d4',
          },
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
                    {selectedHighway || 'Select Highway'}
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
                      {selectedCounty ? formatLocationName(selectedCounty) : 'Select County'}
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

              {/* Reset Button */}
              <TouchableOpacity style={styles.resetButton} onPress={resetFilters}>
                <Ionicons name="refresh-outline" size={18} color="#fff" />
                <Text style={styles.resetButtonText}>Reset Filters</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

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
                />
              </View>
            </View>
          </>
        )}
      </ScrollView>

      {/* Modals */}
      <MultiSelectModal
        visible={showHighwayModal}
        onClose={() => setShowHighwayModal(false)}
        title="Select Highway"
        options={highwayOptions}
        selectedValues={selectedHighway ? [selectedHighway] : []}
        onSelect={values => setSelectedHighway(values[0] || null)}
      />

      <MultiSelectModal
        visible={showCountyModal}
        onClose={() => setShowCountyModal(false)}
        title="Select County"
        options={countyOptions}
        selectedValues={selectedCounty ? [selectedCounty] : []}
        onSelect={values => setSelectedCounty(values[0] || '')}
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
});
