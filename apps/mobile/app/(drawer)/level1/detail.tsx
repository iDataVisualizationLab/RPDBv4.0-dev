import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState, useEffect, useMemo, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking, ActivityIndicator, useWindowDimensions, Image, Modal, TouchableWithoutFeedback } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Section, PROXY_URL } from '@/services/sectionsApi';
import { LineChart } from 'react-native-chart-kit';
import GroupedBarChart from '@/components/GroupedBarChart';
import { useMap } from '@/context/MapContext';

// Format GPS coordinates to 2 decimal places
const formatGPS = (value: string | number | undefined): string | undefined => {
  if (!value) return undefined;
  const str = String(value);
  // If it contains comma (lat, lng format), format each part
  if (str.includes(',')) {
    return str.split(',').map(part => {
      const num = parseFloat(part.trim());
      return isNaN(num) ? part.trim() : num.toFixed(4);
    }).join(', ');
  }
  // Single number
  const num = parseFloat(str);
  return isNaN(num) ? str : num.toFixed(4);
};

interface Report {
  ID?: string;
  Title: string;
  'Research Project Number'?: string;
  Authors?: string;
  Date?: number | string;
  'Performing Organization'?: string;
  Link?: string;
  Image?: string;
}

interface LTEData {
  Year: number;
  S?: number | string;
  M?: number | string;
  L?: number | string;
  Winter?: number | string;
  Summer?: number | string;
}

interface DeflectionData {
  DMI: number;
  [key: string]: number | string;
}

interface SurveyData {
  LTE?: LTEData[];
  Deflection?: DeflectionData[];
}

interface SurveyImage {
  Date: string;
  Path: string;
}

export default function SectionDetailScreen() {
  const { width, height } = useWindowDimensions();
  const screenWidth = width - 56;
  const windowWidth = width;
  const windowHeight = height;
  
  const router = useRouter();
  const { theme } = useMap();
  const { sectionId, sectionData } = useLocalSearchParams<{ sectionId: string; sectionData: string }>();
  
  const section: Section | null = sectionData ? JSON.parse(sectionData) : null;
  const props = section?.properties || {};

  // Collapsible sections state
  const [expanded, setExpanded] = useState({
    sectionData: true,
    surveyData: false,
    reports: false,
  });

  const [reports, setReports] = useState<Report[]>([]);
  const [loadingReports, setLoadingReports] = useState(false);
  const [surveyData, setSurveyData] = useState<SurveyData | null>(null);
  const [loadingSurvey, setLoadingSurvey] = useState(false);
  const [surveyImages, setSurveyImages] = useState<SurveyImage[]>([]);
  const [loadingImages, setLoadingImages] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const scrollRef = useRef<any>(null);

  // Group images by date
  const groupedImages = useMemo(() => {
    return surveyImages.reduce<Record<string, string[]>>((acc, img) => {
      const date = img.Date;
      acc[date] = acc[date] || [];
      acc[date].push(img.Path);
      return acc;
    }, {});
  }, [surveyImages]);

  // Flattened, sorted list of all images (full URLs) for modal paging
  const allImages = useMemo(() => {
    return Object.entries(groupedImages)
      .sort((a, b) => new Date(b[0]).getTime() - new Date(a[0]).getTime())
      .flatMap(([date, imgs]) => imgs.map(p => `${PROXY_URL}${p}`));
  }, [groupedImages]);

  // Scroll modal to the selected image index when opened
  useEffect(() => {
    if (selectedIndex !== null && scrollRef.current) {
      setTimeout(() => {
        try { scrollRef.current.scrollTo({ x: selectedIndex * windowWidth, animated: false }); } catch (e) {}
      }, 50);
    }
  }, [selectedIndex, windowWidth]);

  // Convert date string (MMDDYY format) to readable format
  const formatDate = (dateStr: string): string => {
    if (!dateStr) return 'Unknown Date';
    
    // Handle 6-digit MMDDYY format (e.g., "123022" = December 30, 2022)
    if (/^\d{6}$/.test(dateStr)) {
      const part1 = parseInt(dateStr.slice(0, 2), 10);
      const part2 = parseInt(dateStr.slice(2, 4), 10);
      const yearShort = parseInt(dateStr.slice(4, 6), 10);
      const year = yearShort >= 90 ? 1900 + yearShort : 2000 + yearShort;
      
      const months = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
      ];
      
      const isMonth = (m: number) => m >= 1 && m <= 12;
      const isDay = (d: number) => d >= 1 && d <= 31;
      
      // Try MMDDYY first
      if (isMonth(part1) && isDay(part2)) {
        return `${months[part1 - 1]} ${part2}, ${year}`;
      }
      
      // Try DDMMYY if MMDDYY fails
      if (isDay(part1) && isMonth(part2)) {
        return `${months[part2 - 1]} ${part1}, ${year}`;
      }
    }
    
    // Fallback to standard date parsing
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return dateStr;
      return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  // Fetch reports for this section
  useEffect(() => {
    const fetchReports = async () => {
      if (!section?.sectionId) return;
      setLoadingReports(true);
      try {
        const res = await fetch(`${PROXY_URL}/level_one_sections/reports/reports_info.json`);
        const data = await res.json();
        // Handle both array and keyed object formats
        let reportsList: Report[] = [];
        if (Array.isArray(data)) {
          reportsList = data;
        } else if (data.value && Array.isArray(data.value)) {
          reportsList = data.value;
        } else if (data[section.sectionId]) {
          reportsList = data[section.sectionId];
        }
        setReports(reportsList);
      } catch (err) {
        console.error('Error fetching reports:', err);
      } finally {
        setLoadingReports(false);
      }
    };
    fetchReports();
  }, [section?.sectionId]);

  // Fetch survey data for this section
  useEffect(() => {
    const fetchSurveyData = async () => {
      if (!section?.sectionId) return;
      setLoadingSurvey(true);
      try {
        const res = await fetch(`${PROXY_URL}/level_one_sections/sections/${section.sectionId}/survey_data/${section.sectionId}.json`);
        if (res.ok) {
          const data = await res.json();
          setSurveyData(data);
        }
      } catch (err) {
        console.error('Error fetching survey data:', err);
      } finally {
        setLoadingSurvey(false);
      }
    };
    fetchSurveyData();
  }, [section?.sectionId]);

  // Fetch survey images for this section
  useEffect(() => {
    const fetchSurveyImages = async () => {
      if (!section?.sectionId) return;
      setLoadingImages(true);
      try {
        const res = await fetch(`${PROXY_URL}/level_one_sections/sections/${section.sectionId}/survey_data/pictures/picture_dates.json`);
        if (res.ok) {
          const data = await res.json();
          setSurveyImages(data);
        }
      } catch (err) {
        console.error('Error fetching survey images:', err);
      } finally {
        setLoadingImages(false);
      }
    };
    fetchSurveyImages();
  }, [section?.sectionId]);

  if (!section) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>Section not found</Text>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const openInMaps = () => {
    const url = `https://www.google.com/maps/search/?api=1&query=${section.latitude},${section.longitude}`;
    Linking.openURL(url);
  };

  const openReport = (link: string | undefined) => {
    if (!link) return;
    // If it's a relative path, prepend the proxy URL
    const url = link.startsWith('http') ? link : `${PROXY_URL}/${link}`;
    Linking.openURL(url).catch(err => console.error('Failed to open PDF:', err));
  };

  const toggleSection = (key: keyof typeof expanded) => {
    setExpanded(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const InfoRow = ({ label, value }: { label: string; value: string | number | undefined }) => {
    if (!value || value === '-' || value === 'N/A') return null;
    return (
      <View style={styles.infoRow}>
        <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>{label}</Text>
        <Text style={[styles.infoValue, { color: theme.text }]}>{String(value)}</Text>
      </View>
    );
  };

  const SectionHeader = ({ 
    icon, 
    title, 
    isExpanded, 
    onToggle,
    iconColor = '#2563eb'
  }: { 
    icon: string; 
    title: string; 
    isExpanded: boolean; 
    onToggle: () => void;
    iconColor?: string;
  }) => (
    <TouchableOpacity style={[styles.accordionHeader, { borderBottomColor: theme.border }]} onPress={onToggle}>
      <View style={styles.accordionLeft}>
        <Ionicons name={icon as any} size={20} color={iconColor} />
        <Text style={[styles.accordionTitle, { color: theme.text }]}>{title}</Text>
      </View>
      <Ionicons 
        name={isExpanded ? 'chevron-down' : 'chevron-forward'} 
        size={20} 
        color={theme.textSecondary} 
      />
    </TouchableOpacity>
  );

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.surface }]}>
      {/* Header Card */}
      <View style={[styles.headerCard, { backgroundColor: theme.primary }]}>
        <Text style={styles.sectionId}>{section.sectionId}</Text>
        <TouchableOpacity style={styles.closeButton} onPress={() => router.back()}>
          <Ionicons name="close" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Section Data Accordion */}
      <View style={[styles.accordionContainer, { backgroundColor: theme.background }]}>
        <SectionHeader 
          icon="document-text" 
          title="Section Data" 
          isExpanded={expanded.sectionData}
          onToggle={() => toggleSection('sectionData')}
        />
        
        {expanded.sectionData && (
          <View style={styles.accordionContent}>
            {/* Section Information */}
            <Text style={[styles.subSectionTitle, { color: theme.text }]}>Section Information</Text>
            
            {/* Location Information */}
            <View style={styles.infoGroup}>
              <Text style={[styles.infoGroupTitle, { color: theme.text }]}>Location Information</Text>
              <View style={styles.infoGrid}>
                <View style={styles.infoGridItem}>
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>District</Text>
                  <Text style={[styles.infoValue, { color: theme.text }]}>{props['District'] || section.district}</Text>
                </View>
                <View style={styles.infoGridItem}>
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>County</Text>
                  <Text style={[styles.infoValue, { color: theme.text }]}>{props['County'] || section.county}</Text>
                </View>
              </View>
              <View style={styles.infoGrid}>
                <View style={styles.infoGridItem}>
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>Road ID</Text>
                  <Text style={[styles.infoValue, { color: theme.text }]}>{props['Highway'] || section.highway}</Text>
                </View>
                <View style={styles.infoGridItem}>
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>Direction</Text>
                  <Text style={[styles.infoValue, { color: theme.text }]}>{props['Direction'] || section.direction}</Text>
                </View>
              </View>
              <InfoRow label="GPS (Start)" value={formatGPS(props['GPS (Start)'])} />
              <InfoRow label="GPS (End)" value={formatGPS(props['GPS (End)'])} />
              <InfoRow label="Reference Marker" value={props['Reference Marker']} />
            </View>

            {/* Pavement Information */}
            <View style={styles.infoGroup}>
              <Text style={[styles.infoGroupTitle, { color: theme.text }]}>Pavement Information</Text>
              <View style={styles.infoGrid}>
                <View style={styles.infoGridItem}>
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>Pavement Type</Text>
                  <Text style={[styles.infoValue, { color: theme.text }]}>{props['Pavement Type'] || section.pavementType}</Text>
                </View>
                <View style={styles.infoGridItem}>
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>Thickness</Text>
                  <Text style={[styles.infoValue, { color: theme.text }]}>{props['Thickness (in.)'] ? `${props['Thickness (in.)']} in.` : '-'}</Text>
                </View>
              </View>
              <View style={styles.infoGrid}>
                <View style={styles.infoGridItem}>
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>No. of Lanes</Text>
                  <Text style={[styles.infoValue, { color: theme.text }]}>{props['No of Lanes'] || '-'}</Text>
                </View>
                <View style={styles.infoGridItem}>
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>Shoulder Type</Text>
                  <Text style={[styles.infoValue, { color: theme.text }]}>{props['Shoulder Type'] || '-'}</Text>
                </View>
              </View>
              <InfoRow label="Surface Texture" value={props['Surface Texture']} />
              <InfoRow label="Concrete CAT" value={props['Concrete CAT']} />
              <InfoRow label="Base Type" value={props['Base Type']} />
              <InfoRow label="Subgrade Type" value={props['Subgrade Type']} />
            </View>

            {/* Construction Information */}
            <View style={styles.infoGroup}>
              <Text style={[styles.infoGroupTitle, { color: theme.text }]}>Construction Information</Text>
              <View style={styles.infoGrid}>
                <View style={styles.infoGridItem}>
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>CSJ</Text>
                  <Text style={[styles.infoValue, { color: theme.text }]}>{props['CCSJ'] || props['CSJ'] || '-'}</Text>
                </View>
                <View style={styles.infoGridItem}>
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>Length</Text>
                  <Text style={[styles.infoValue, { color: theme.text }]}>{props['Length'] || section.length || '-'}</Text>
                </View>
              </View>
              <View style={styles.infoGrid}>
                <View style={styles.infoGridItem}>
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>Construction Year</Text>
                  <Text style={[styles.infoValue, { color: theme.text }]}>{props['Construction Year'] || section.constructionYear || '-'}</Text>
                </View>
                <View style={styles.infoGridItem}>
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>Vertical Alignment</Text>
                  <Text style={styles.infoValue}>{props['Vertical Alignment'] || '-'}</Text>
                </View>
              </View>
              <InfoRow label="Horizontal Alignment" value={props['Horizontal Alignment']} />
              <InfoRow label="Drainage" value={props['Drainage']} />
            </View>

            {/* Map Button */}
            <TouchableOpacity style={styles.mapButton} onPress={openInMaps}>
              <Ionicons name="location" size={18} color="#fff" />
              <Text style={styles.mapButtonText}>View on Map</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Survey Data Accordion */}
      <View style={[styles.accordionContainer, { backgroundColor: theme.background }]}>
        <SectionHeader 
          icon="bar-chart" 
          title="Survey Data" 
          isExpanded={expanded.surveyData}
          onToggle={() => toggleSection('surveyData')}
          iconColor="#2563eb"
        />
        
        {expanded.surveyData && (
          <View style={styles.accordionContent}>
            {(loadingSurvey || loadingImages) ? (
              <ActivityIndicator size="small" color="#2563eb" />
            ) : (
              <>
                {/* LTE by Crack Spacing - Grouped Bar Chart */}
                {surveyData?.LTE && surveyData.LTE.some(d => typeof d.S === 'number' || typeof d.M === 'number' || typeof d.L === 'number') && (
                  <View style={styles.chartSection}>
                    <Text style={[styles.chartTitle, { color: theme.text }]}>LTE by Crack Spacing</Text>
                    <View style={styles.legendRow}>
                      <View style={styles.legendItem}>
                        <View style={[styles.legendDot, { backgroundColor: '#4CAF50' }]} />
                        <Text style={[styles.legendText, { color: theme.textSecondary }]}>Small</Text>
                      </View>
                      <View style={styles.legendItem}>
                        <View style={[styles.legendDot, { backgroundColor: '#FF9800' }]} />
                        <Text style={[styles.legendText, { color: theme.textSecondary }]}>Medium</Text>
                      </View>
                      <View style={styles.legendItem}>
                        <View style={[styles.legendDot, { backgroundColor: '#E53935' }]} />
                        <Text style={[styles.legendText, { color: theme.textSecondary }]}>Large</Text>
                      </View>
                    </View>
                    
                    {(() => {
                      const lteData = surveyData!.LTE!;
                      const labels = lteData.map(d => String(d.Year));
                      const smallData = lteData.map(d => typeof d.S === 'number' ? d.S : 0);
                      const mediumData = lteData.map(d => typeof d.M === 'number' ? d.M : 0);
                      const largeData = lteData.map(d => typeof d.L === 'number' ? d.L : 0);
                      
                      return (
                        <GroupedBarChart
                          labels={labels}
                          datasets={[
                            { data: smallData, color: '#4CAF50', label: 'Small' },
                            { data: mediumData, color: '#FF9800', label: 'Medium' },
                            { data: largeData, color: '#E53935', label: 'Large' },
                          ]}
                          width={Math.max(screenWidth, labels.length * 70)}
                          height={280}
                          yAxisSuffix=""
                          yAxisTitle="LTE (%)"
                          xAxisTitle="Year"
                          fromZero
                        />
                      );
                    })()}
                    
                    {/* Data Table below chart */}
                    <View style={styles.dataTable}>
                      <View style={styles.tableHeader}>
                        <Text style={[styles.tableCell, styles.tableHeaderText]}>Year</Text>
                        <Text style={[styles.tableCell, styles.tableHeaderText]}>S</Text>
                        <Text style={[styles.tableCell, styles.tableHeaderText]}>M</Text>
                        <Text style={[styles.tableCell, styles.tableHeaderText]}>L</Text>
                      </View>
                      {surveyData!.LTE!.map((row, idx) => (
                        <View key={idx} style={styles.tableRow}>
                          <Text style={styles.tableCell}>{row.Year}</Text>
                          <Text style={[styles.tableCell, { color: '#4CAF50', fontWeight: '600' }]}>{typeof row.S === 'number' ? row.S : '-'}</Text>
                          <Text style={[styles.tableCell, { color: '#FF9800', fontWeight: '600' }]}>{typeof row.M === 'number' ? row.M : '-'}</Text>
                          <Text style={[styles.tableCell, { color: '#E53935', fontWeight: '600' }]}>{typeof row.L === 'number' ? row.L : '-'}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                )}

                {/* LTE by Season - Grouped Bar Chart */}
                {surveyData?.LTE && surveyData.LTE.some(d => typeof d.Winter === 'number' || typeof d.Summer === 'number') && (
                  <View style={styles.chartSection}>
                    <Text style={[styles.chartTitle, { color: theme.text }]}>LTE by Season</Text>
                    <View style={styles.legendRow}>
                      <View style={styles.legendItem}>
                        <View style={[styles.legendDot, { backgroundColor: '#1565C0' }]} />
                        <Text style={[styles.legendText, { color: theme.textSecondary }]}>Winter</Text>
                      </View>
                      <View style={styles.legendItem}>
                        <View style={[styles.legendDot, { backgroundColor: '#FF3D00' }]} />
                        <Text style={[styles.legendText, { color: theme.textSecondary }]}>Summer</Text>
                      </View>
                    </View>
                    
                    {(() => {
                      const lteData = surveyData!.LTE!;
                      const labels = lteData.map(d => String(d.Year));
                      const winterData = lteData.map(d => typeof d.Winter === 'number' ? d.Winter : 0);
                      const summerData = lteData.map(d => typeof d.Summer === 'number' ? d.Summer : 0);
                      
                      return (
                        <GroupedBarChart
                          labels={labels}
                          datasets={[
                            { data: winterData, color: '#1565C0', label: 'Winter' },
                            { data: summerData, color: '#FF3D00', label: 'Summer' },
                          ]}
                          width={Math.max(screenWidth, labels.length * 70)}
                          height={280}
                          yAxisSuffix=""
                          yAxisTitle="LTE (%)"
                          xAxisTitle="Year"
                          fromZero
                        />
                      );
                    })()}
                    
                    {/* Data Table below chart */}
                    <View style={styles.dataTable}>
                      <View style={styles.tableHeader}>
                        <Text style={[styles.tableCell, styles.tableHeaderText]}>Year</Text>
                        <Text style={[styles.tableCell, styles.tableHeaderText]}>Winter</Text>
                        <Text style={[styles.tableCell, styles.tableHeaderText]}>Summer</Text>
                      </View>
                      {surveyData!.LTE!.map((row, idx) => (
                        <View key={idx} style={styles.tableRow}>
                          <Text style={styles.tableCell}>{row.Year}</Text>
                          <Text style={[styles.tableCell, { color: '#1565C0', fontWeight: '600' }]}>{typeof row.Winter === 'number' ? row.Winter : '-'}</Text>
                          <Text style={[styles.tableCell, { color: '#FF3D00', fontWeight: '600' }]}>{typeof row.Summer === 'number' ? row.Summer : '-'}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                )}

                {/* Deflection Data - Line Chart */}
                {surveyData?.Deflection && surveyData.Deflection.length > 0 && (
                  <View style={styles.chartSection}>
                    <Text style={[styles.chartTitle, { color: theme.text }]}>Deflection Data</Text>
                    
                    {(() => {
                      const deflData = surveyData!.Deflection!;
                      
                      // Get ALL unique keys from ALL data points
                      const allKeys = Array.from(new Set(
                        deflData.flatMap((item: any) => Object.keys(item))
                      )).filter(k => k !== 'DMI');
                      
                      // Use all data points, starting from DMI 0
                      const labels = deflData.map(d => String(d.DMI));
                      
                      // Extended color palette for all seasons
                      const colors = [
                        '#3b82f6', '#ef4444', '#22c55e', '#f59e0b', '#8b5cf6', '#ec4899',
                        '#06b6d4', '#84cc16', '#f97316', '#6366f1', '#14b8a6', '#a855f7'
                      ];
                      
                      // Create datasets - use undefined check to handle sparse data
                      // For missing values, use the average of adjacent values or skip
                      const datasets = allKeys.map((key, idx) => ({
                        data: deflData.map((d, i) => {
                          const val = d[key];
                          if (val !== undefined && val !== null && val !== '') {
                            return Number(val);
                          }
                          // For missing values, try to interpolate from neighbors
                          const prev = i > 0 ? deflData[i-1][key] : null;
                          const next = i < deflData.length - 1 ? deflData[i+1][key] : null;
                          if (prev && next) return (Number(prev) + Number(next)) / 2;
                          if (prev) return Number(prev);
                          if (next) return Number(next);
                          return 0; // Last resort
                        }),
                        color: () => colors[idx % colors.length],
                        strokeWidth: 2,
                      }));
                      
                      return (
                        <>
                          <Text style={styles.chartSubtitle}>
                            {deflData.length} measurement points along DMI (ft)
                          </Text>
                          
                          <View style={styles.legendContainer}>
                            {allKeys.map((key, idx) => (
                              <View key={key} style={styles.legendItem}>
                                <View style={[styles.legendDot, { backgroundColor: colors[idx % colors.length] }]} />
                                <Text style={styles.legendText}>{key.replace('_', ' ')}</Text>
                              </View>
                            ))}
                          </View>
                          
                          <View style={styles.axisContainer}>
                            <View style={styles.yAxisColumn}>
                              <Text style={styles.yAxisLabel}>Deflection (Mils)</Text>
                            </View>
                            <View style={styles.chartAndXAxis}>
                              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                                <LineChart
                                  data={{
                                    labels: labels.length > 10 
                                      ? labels.filter((_, i) => i % Math.ceil(labels.length / 10) === 0)
                                      : labels,
                                    datasets: datasets.length > 0 ? datasets : [{ data: [0] }],
                                  }}
                                  width={Math.max(screenWidth, labels.length * 30)}
                                  height={280}
                                  yAxisLabel=""
                                  yAxisSuffix=""
                                  fromZero
                                  withShadow={false}
                                  withInnerLines={true}
                                  chartConfig={{
                                    backgroundColor: '#ffffff',
                                    backgroundGradientFrom: '#ffffff',
                                    backgroundGradientTo: '#ffffff',
                                    decimalPlaces: 1,
                                    color: (opacity = 1) => `rgba(59, 130, 246, ${opacity})`,
                                    labelColor: () => '#6b7280',
                                    fillShadowGradientOpacity: 0,
                                    propsForBackgroundLines: {
                                      strokeDasharray: '3 3',
                                      stroke: '#e5e7eb',
                                    },
                                    propsForDots: {
                                      r: '3',
                                    },
                                  }}
                                  bezier
                                  style={styles.chartStyle}
                                />
                              </ScrollView>
                              <View style={styles.xAxisRow}>
                                <Text style={styles.xAxisLabel}>DMI (ft)</Text>
                              </View>
                            </View>
                          </View>
                          
                          {/* Summary stats - show all seasons */}
                          <View style={styles.deflectionSummary}>
                            {allKeys.map((key, idx) => {
                              const values = deflData.map(d => Number(d[key]) || 0).filter(v => v > 0);
                              const avg = values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : 0;
                              return (
                                <View key={idx} style={styles.deflectionItem}>
                                  <Text style={[styles.deflectionLabel, { color: colors[idx % colors.length] }]}>{key.replace('_', ' ')}</Text>
                                  <Text style={styles.deflectionValue}>
                                    Avg: {avg.toFixed(2)}
                                  </Text>
                                </View>
                              );
                            })}
                          </View>
                        </>
                      );
                    })()}
                  </View>
                )}

                {/* Survey Images Section */}
                {Object.keys(groupedImages).length > 0 && (
                  <View style={styles.chartSection}>
                    <Text style={[styles.chartTitle, { color: theme.text }]}>Survey Images</Text>
                    {Object.entries(groupedImages)
                      .sort((a, b) => new Date(b[0]).getTime() - new Date(a[0]).getTime())
                      .map(([date, images]) => (
                        <View key={date} style={styles.imageGroup}>
                          <Text style={[styles.imageGroupDate, { color: theme.text }]}>{formatDate(date)}</Text>
                          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.imageScrollView}>
                            {images.map((imagePath, idx) => {
                              const fullUrl = `${PROXY_URL}${imagePath}`;
                              const flatIndex = allImages.indexOf(fullUrl);
                              return (
                                <TouchableOpacity 
                                  key={idx} 
                                  onPress={() => setSelectedIndex(flatIndex >= 0 ? flatIndex : 0)}
                                  style={styles.imageThumbnailContainer}
                                >
                                  <Image
                                    source={{ uri: fullUrl }}
                                    style={styles.imageThumbnail}
                                    resizeMode="cover"
                                  />
                                </TouchableOpacity>
                              );
                            })}
                          </ScrollView>
                        </View>
                      ))}
                  </View>
                )}

                {/* Empty state - show if no charts AND no images */}
                {!(surveyData?.LTE?.some(d => d.S || d.M || d.L || d.Winter || d.Summer)) && 
                 !(surveyData?.Deflection && surveyData.Deflection.length > 0) && 
                 Object.keys(groupedImages).length === 0 && (
                  <View style={styles.emptyReports}>
                    <Ionicons name="bar-chart-outline" size={40} color="#9ca3af" />
                    <Text style={styles.emptyReportsText}>No survey data available</Text>
                  </View>
                )}
              </>
            )}
          </View>
        )}
      </View>

      {/* Image Modal */}
      <Modal
        visible={selectedIndex !== null}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setSelectedIndex(null)}
      >
        <View style={styles.modalOverlay}>
          <TouchableWithoutFeedback onPress={() => setSelectedIndex(null)}>
            <View style={styles.modalOverlayTouchable} />
          </TouchableWithoutFeedback>
          <View style={styles.modalContent}>
            <TouchableOpacity style={styles.modalCloseButton} onPress={() => setSelectedIndex(null)}>
              <Ionicons name="close" size={28} color="#fff" />
            </TouchableOpacity>
            <ScrollView
              horizontal
              pagingEnabled
              ref={scrollRef}
              showsHorizontalScrollIndicator={false}
            >
              {allImages.map((url, i) => (
                <View key={i} style={{ width: windowWidth, justifyContent: 'center', alignItems: 'center' }}>
                  <Image
                    source={{ uri: url }}
                    style={[styles.fullImage, { width: windowWidth, height: windowHeight * 0.8 }]}
                    resizeMode="contain"
                  />
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Reports Accordion */}
      <View style={[styles.accordionContainer, { backgroundColor: theme.background }]}>
        <SectionHeader 
          icon="document" 
          title="Reports" 
          isExpanded={expanded.reports}
          onToggle={() => toggleSection('reports')}
          iconColor="#2563eb"
        />
        
        {expanded.reports && (
          <View style={styles.accordionContent}>
            {loadingReports ? (
              <ActivityIndicator size="small" color="#2563eb" />
            ) : reports.length > 0 ? (
              <>
                <Text style={[styles.availableReports, { color: theme.text }]}>Available Reports</Text>
                {reports.map((report, idx) => (
                  <View key={idx} style={[styles.reportCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                    <Text style={[styles.reportTitle, { color: theme.text }]}>{report.Title}</Text>
                    <View style={styles.reportMeta}>
                      {report['Research Project Number'] && (
                        <Text style={[styles.reportMetaText, { color: theme.textSecondary }]}>
                          <Text style={[styles.reportMetaLabel, { color: theme.text }]}>Research Project: </Text>
                          {report['Research Project Number']}
                        </Text>
                      )}
                      {report.Authors && (
                        <Text style={[styles.reportMetaText, { color: theme.textSecondary }]}>
                          <Text style={[styles.reportMetaLabel, { color: theme.text }]}>Authors: </Text>
                          {report.Authors}
                        </Text>
                      )}
                      {report.Date && (
                        <Text style={[styles.reportMetaText, { color: theme.textSecondary }]}>
                          <Text style={[styles.reportMetaLabel, { color: theme.text }]}>Date: </Text>
                          {report.Date}
                        </Text>
                      )}
                      {report['Performing Organization'] && (
                        <Text style={[styles.reportMetaText, { color: theme.textSecondary }]}>
                          <Text style={[styles.reportMetaLabel, { color: theme.text }]}>Organization: </Text>
                          {report['Performing Organization']}
                        </Text>
                      )}
                    </View>
                    {report.Link && (
                      <TouchableOpacity 
                        style={styles.viewReportButton}
                        onPress={() => openReport(report.Link)}
                      >
                        <Ionicons name="document-text" size={16} color="#fff" />
                        <Text style={styles.viewReportText}>View Report</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                ))}
              </>
            ) : (
              <View style={styles.emptyReports}>
                <Ionicons name="document-text-outline" size={40} color="#9ca3af" />
                <Text style={styles.emptyReportsText}>No reports available for this section</Text>
              </View>
            )}
          </View>
        )}
      </View>

      <View style={styles.bottomPadding} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f3f4f6',
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    fontSize: 16,
    color: '#dc2626',
    marginBottom: 16,
  },
  backButton: {
    backgroundColor: '#2563eb',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  backButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  headerCard: {
    backgroundColor: '#1e3a5f',
    padding: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionId: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#fff',
  },
  closeButton: {
    padding: 4,
  },
  accordionContainer: {
    margin: 12,
    marginBottom: 0,
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  accordionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#f9fafb',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  accordionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  accordionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
  },
  accordionContent: {
    padding: 16,
  },
  subSectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2563eb',
    marginBottom: 16,
  },
  infoGroup: {
    marginBottom: 20,
  },
  infoGroupTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  infoGrid: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  infoGridItem: {
    flex: 1,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  infoLabel: {
    fontSize: 13,
    color: '#6b7280',
    marginBottom: 2,
  },
  infoValue: {
    fontSize: 14,
    color: '#1f2937',
    fontWeight: '500',
  },
  mapButton: {
    backgroundColor: '#2563eb',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
    borderRadius: 8,
    marginTop: 8,
    gap: 8,
  },
  mapButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  availableReports: {
    fontSize: 15,
    fontWeight: '600',
    color: '#2563eb',
    marginBottom: 12,
  },
  reportCard: {
    backgroundColor: '#f9fafb',
    borderRadius: 8,
    padding: 14,
    marginBottom: 12,
  },
  reportTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#2563eb',
    marginBottom: 10,
    lineHeight: 20,
  },
  reportMeta: {
    gap: 4,
    marginBottom: 12,
  },
  reportMetaText: {
    fontSize: 13,
    color: '#4b5563',
    lineHeight: 18,
  },
  reportMetaLabel: {
    fontWeight: '600',
    color: '#374151',
  },
  viewReportButton: {
    backgroundColor: '#2563eb',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
    borderRadius: 6,
    gap: 6,
    alignSelf: 'flex-start',
  },
  viewReportText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
  },
  emptyReports: {
    alignItems: 'center',
    padding: 24,
  },
  emptyReportsText: {
    color: '#9ca3af',
    fontSize: 14,
    marginTop: 8,
  },
  // Survey Data styles
  chartSection: {
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  chartTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#2563eb',
    marginBottom: 8,
  },
  chartSubtitle: {
    fontSize: 13,
    color: '#6b7280',
    marginBottom: 8,
    fontStyle: 'italic',
  },
  legendRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 16,
  },
  legendContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 16,
    marginTop: 4,
    padding: 12,
    backgroundColor: '#f9fafb',
    borderRadius: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  legendDot: {
    width: 14,
    height: 14,
    borderRadius: 3,
  },
  legendText: {
    fontSize: 13,
    color: '#374151',
    fontWeight: '500',
  },
  dataTable: {
    backgroundColor: '#f9fafb',
    borderRadius: 8,
    overflow: 'hidden',
    marginTop: 12,
  },
  chartStyle: {
    borderRadius: 8,
    marginVertical: 8,
    paddingRight: 34,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#e5e7eb',
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  tableHeaderText: {
    fontWeight: '600',
    color: '#374151',
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  tableCell: {
    flex: 1,
    fontSize: 13,
    color: '#1f2937',
  },
  deflectionSummary: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
    marginTop: 12,
  },
  deflectionItem: {
    backgroundColor: '#dbeafe',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    minWidth: '45%',
  },
  deflectionLabel: {
    fontSize: 11,
    color: '#2563eb',
    marginBottom: 2,
  },
  deflectionValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e40af',
  },
  moreDataNote: {
    fontSize: 12,
    color: '#6b7280',
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: 8,
  },
  bottomPadding: {
    height: 32,
  },
  axisContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
    marginTop: 2,
  },
  yAxisColumn: {
    width: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingRight: 2,
  },
  yAxisLabel: {
    transform: [{ rotate: '-90deg' }],
    fontSize: 13,
    color: '#374151',
    fontWeight: '600',
    width: 120,
    textAlign: 'center',
  },
  chartAndXAxis: {
    flex: 1,
  },
  xAxisRow: {
    marginTop: -8,
    alignItems: 'center',
    paddingBottom: 4,
  },
  xAxisLabel: {
    fontSize: 13,
    color: '#374151',
    fontWeight: '600',
  },
  // Survey Images styles
  imageGroup: {
    marginBottom: 16,
  },
  imageGroupDate: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  imageScrollView: {
    flexGrow: 0,
  },
  imageThumbnailContainer: {
    marginRight: 10,
    borderRadius: 8,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  imageThumbnail: {
    width: 120,
    height: 90,
    backgroundColor: '#e5e7eb',
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalOverlayTouchable: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.9)'
  },
  modalContent: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCloseButton: {
    position: 'absolute',
    top: 50,
    right: 20,
    zIndex: 10,
    padding: 8,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 20,
  },
  fullImage: {
    width: '100%',
    height: '80%',
  },
});
