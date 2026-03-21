import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState, useEffect, useMemo, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking, useWindowDimensions, Image, Modal, TouchableWithoutFeedback, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Section, PROXY_URL, API_BASE } from '@/services/sectionsApi';
import { authFetch } from '@/services/api';
import { LineChart } from 'react-native-chart-kit';
import GroupedBarChart from '@/components/GroupedBarChart';
import { useMap } from '@/context/MapContext';

interface SurveyImage {
  Date: string;
  Path: string;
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

export default function ExperimentalDetailScreen() {
  const { width, height } = useWindowDimensions();
  const screenWidth = width - 56;
  const windowWidth = width;
  const windowHeight = height;
  
  const router = useRouter();
  const { theme } = useMap();
  const { sectionId, sectionData, categoryTitle, categoryId } = useLocalSearchParams<{ 
    sectionId: string; 
    sectionData: string;
    categoryTitle: string;
    categoryId?: string;
  }>();

  const section: Section | null = sectionData ? JSON.parse(sectionData) : null;
  const props = section?.properties || {};

  // Collapsible sections state
  const [expanded, setExpanded] = useState({
    sectionData: true,
    surveyData: false,
    reports: false,
  });

  // Survey data state
  const [surveyData, setSurveyData] = useState<SurveyData | null>(null);
  const [loadingSurvey, setLoadingSurvey] = useState(false);
  const [surveyImages, setSurveyImages] = useState<SurveyImage[]>([]);
  const [loadingImages, setLoadingImages] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [resourceId, setResourceId] = useState<number | null>(null);
  const [fullSectionData, setFullSectionData] = useState<any | null>(null);
  const scrollRef = useRef<any>(null);

  // Fetch ResourceId from DB on mount
  useEffect(() => {
    if (!section?.id) return;
    authFetch(`${API_BASE}/db/sections/${section.id}`)
      .then(res => res.json())
      .then(json => { const full = json?.data ?? json; setResourceId(full?.ResourceId ?? null); setFullSectionData(full ?? null); })
      .catch(() => {});
  }, [section?.id]);

  // Reports state
  const [reports, setReports] = useState<Report[]>([]);
  const [loadingReports, setLoadingReports] = useState(false);

  // Group images by date
  const groupedImages = useMemo(() => {
    return surveyImages.reduce<Record<string, string[]>>((acc, img) => {
      const date = img.Date;
      acc[date] = acc[date] || [];
      acc[date].push(img.Path);
      return acc;
    }, {});
  }, [surveyImages]);

  const allImages = useMemo(() => {
    return Object.entries(groupedImages)
      .sort((a, b) => new Date(b[0]).getTime() - new Date(a[0]).getTime())
      .flatMap(([date, imgs]) => imgs.map(p => p.startsWith('http') ? p : `${PROXY_URL}${p}`));
  }, [groupedImages]);

  const isNumberLike = (v: any) => {
    if (v === null || v === undefined || v === '') return false;
    if (typeof v === 'number' && Number.isFinite(v)) return true;
    if (typeof v === 'string') return !isNaN(Number(v));
    return false;
  };

  useEffect(() => {
    if (selectedIndex !== null && scrollRef.current) {
      setTimeout(() => { try { scrollRef.current.scrollTo({ x: selectedIndex * windowWidth, animated: false }); } catch (e) {} }, 50);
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

  // Fetch surveys + images + reports from DB once resourceId is known
  useEffect(() => {
    if (!section?.id || resourceId === null) return;

    setLoadingSurvey(true);
    Promise.all([
      authFetch(`${API_BASE}/db/sections/${section.id}/lte?resource_id=${resourceId}`).then(r => r.json()),
      authFetch(`${API_BASE}/db/sections/${section.id}/deflection?resource_id=${resourceId}`).then(r => r.json()),
    ]).then(([lteJson, deflJson]) => {
      // Raw API returns fltSmall, fltMedium, fltLarge (not values.S/M/L)
      const lteRows: any[] = lteJson?.data ?? lteJson ?? [];
      const byYearAcc: Record<number, { S: number[]; M: number[]; L: number[]; Winter: number[]; Summer: number[] }> = {};
      for (const row of lteRows) {
        const yr = row.intYear;
        if (!yr) continue;
        if (!byYearAcc[yr]) byYearAcc[yr] = { S: [], M: [], L: [], Winter: [], Summer: [] };
        const s = row.fltSmall, m = row.fltMedium, l = row.fltLarge;
        if (s != null) byYearAcc[yr].S.push(s);
        if (m != null) byYearAcc[yr].M.push(m);
        if (l != null) byYearAcc[yr].L.push(l);
        const vals = [s, m, l].filter((v): v is number => v != null);
        if (vals.length > 0) {
          const seasonAvg = vals.reduce((a, b) => a + b, 0) / vals.length;
          const season = (row.strSeason || '').toLowerCase();
          if (season.includes('winter')) byYearAcc[yr].Winter.push(seasonAvg);
          if (season.includes('summer')) byYearAcc[yr].Summer.push(seasonAvg);
        }
      }
      const lteAvg = (arr: number[]) => arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : undefined;
      const lteSurveys: LTEData[] = Object.entries(byYearAcc)
        .map(([yr, acc]) => ({
          Year: Number(yr),
          S: lteAvg(acc.S),
          M: lteAvg(acc.M),
          L: lteAvg(acc.L),
          Winter: lteAvg(acc.Winter),
          Summer: lteAvg(acc.Summer),
        }))
        .sort((a, b) => a.Year - b.Year);

      // Raw API returns fltDmi0Value, fltDmi50Value, etc. (not a values object)
      const deflSurveys: any[] = deflJson?.data ?? deflJson ?? [];
      let deflRows: DeflectionData[] = [];
      if (deflSurveys.length > 0) {
        const dmiSet = new Set<number>();
        deflSurveys.forEach((s: any) => {
          Object.keys(s).forEach(k => {
            if (k.startsWith('fltDmi') && k.endsWith('Value')) {
              const dmi = Number(k.replace('fltDmi', '').replace('Value', ''));
              if (!isNaN(dmi)) dmiSet.add(dmi);
            }
          });
        });
        const dmiPositions = Array.from(dmiSet).sort((a, b) => a - b);
        deflRows = dmiPositions.map(dmi => {
          const entry: DeflectionData = { DMI: dmi };
          deflSurveys.forEach((s: any) => {
            const key = `${s.intYear} ${s.strSeason || ''}`.trim();
            const val = s[`fltDmi${dmi}Value`];
            if (val != null) entry[key] = val;
          });
          return entry;
        });
      }
      setSurveyData({ LTE: lteSurveys.length > 0 ? lteSurveys : undefined, Deflection: deflRows.length > 0 ? deflRows : undefined });
    }).catch(e => console.error('Error fetching surveys:', e)).finally(() => setLoadingSurvey(false));

    setLoadingImages(true);
    authFetch(`${API_BASE}/db/sections/${section.id}/survey_images?resource_id=${resourceId}`)
      .then(r => r.json()).then(json => {
        const rows: any[] = json?.data ?? json ?? [];
        setSurveyImages(rows.map(r => ({ Date: r.datDate || '', Path: r.strUrlPath || '' })));
      }).catch(e => console.error('Error fetching images:', e)).finally(() => setLoadingImages(false));

    setLoadingReports(true);
    authFetch(`${API_BASE}/db/assets/by-resource/${resourceId}?asset_type_code=REPORT`)
      .then(r => r.json()).then(json => {
        const rows: any[] = json?.data ?? json ?? [];
        setReports(rows.map(r => ({
          ID: String(r.intId || ''), Title: r.strName || 'Untitled',
          'Research Project Number': r.strResearchProject, Authors: r.strAuthors,
          Date: r.datAssetDate, 'Performing Organization': r.strOrganization,
          Link: r.strFilePath || r.strUrlPath, Image: r.strImgPath,
        })));
      }).catch(e => console.error('Error fetching reports:', e)).finally(() => setLoadingReports(false));
  }, [section?.id, resourceId]);

  // Open report URL
  const openReport = (link: string | undefined) => {
    if (!link) return;
    // If it's a relative path, prepend the proxy URL
    const url = link.startsWith('http') ? link : `${PROXY_URL}/${link}`;
    Linking.openURL(url);
  };

  if (!section) {
    return (
      <View style={styles.centered}>
        <Ionicons name="alert-circle-outline" size={48} color="#dc2626" />
        <Text style={styles.errorText}>Section not found</Text>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const openInMaps = () => {
    if (section.latitude && section.longitude) {
      const url = `https://www.google.com/maps/search/?api=1&query=${section.latitude},${section.longitude}`;
      Linking.openURL(url);
    }
  };

  const toggleSection = (key: keyof typeof expanded) => {
    setExpanded(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const InfoRow = ({ label, value }: { label: string; value: string | number | undefined }) => {
    if (!value || value === '-' || value === 'N/A') return null;
    return (
      <View style={styles.infoRow}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{String(value)}</Text>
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

  // Check if there's any survey data or images
  const hasSurveyContent = surveyData?.LTE?.length || surveyData?.Deflection?.length || Object.keys(groupedImages).length > 0;

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.surface }]}>
      {/* Header Card */}
      <View style={[styles.headerCard, { backgroundColor: theme.primary }]}>
        {categoryTitle && (
          <View style={styles.categoryBadge}>
            <Text style={styles.categoryText}>{categoryTitle}</Text>
          </View>
        )}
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
          <View style={[styles.accordionContent, { borderTopColor: theme.border }]}>
            {/* Location Information */}
            <View style={styles.infoGroup}>
              <Text style={styles.infoGroupTitle}>Location Information</Text>
              <View style={styles.infoGrid}>
                <View style={styles.infoGridItem}>
                  <Text style={styles.infoLabel}>District</Text>
                  <Text style={styles.infoValue}>{props['District'] || props['DIST'] || section.district}</Text>
                </View>
                <View style={styles.infoGridItem}>
                  <Text style={styles.infoLabel}>County</Text>
                  <Text style={styles.infoValue}>{props['County'] || fullSectionData?.CountyName || section.county}</Text>
                </View>
              </View>
              <View style={styles.infoGrid}>
                <View style={styles.infoGridItem}>
                  <Text style={styles.infoLabel}>Road ID</Text>
                  <Text style={styles.infoValue}>{props['Highway'] || props['HWY'] || fullSectionData?.HighwayName || section.highway}</Text>
                </View>
                <View style={styles.infoGridItem}>
                  <Text style={styles.infoLabel}>GPS (Start)</Text>
                  <Text style={styles.infoValue}>{section.latitude?.toFixed(6)}, {section.longitude?.toFixed(6)}</Text>
                </View>
              </View>
              <InfoRow label="GPS (End)" value={props['GPS (End)']} />
              <InfoRow label="Reference Marker" value={props['Reference Marker'] || section.refMarker} />
            </View>

            {/* Pavement Information */}
            <View style={styles.infoGroup}>
              <Text style={styles.infoGroupTitle}>Pavement Information</Text>
              <View style={styles.infoGrid}>
                <View style={styles.infoGridItem}>
                  <Text style={styles.infoLabel}>Pavement Type</Text>
                  <Text style={styles.infoValue}>{props['Pavement Type'] || props['Pvmt Type'] || fullSectionData?.PavementTypeName || section.pavementType || '-'}</Text>
                </View>
                <View style={styles.infoGridItem}>
                  <Text style={styles.infoLabel}>Thickness</Text>
                  <Text style={styles.infoValue}>{props['Thickness'] || props['Thickness (in.)'] || (fullSectionData?.fltThicknessOfPavement ? `${fullSectionData.fltThicknessOfPavement} in.` : '-')}</Text>
                </View>
              </View>
              <InfoRow label="Subbase" value={props['Subbase'] || props['Subbase Type']} />
              <InfoRow label="Subgrade" value={props['Subgrade'] || props['Subgrade Type']} />
            </View>

            {/* Construction Information */}
            <View style={styles.infoGroup}>
              <Text style={styles.infoGroupTitle}>Construction Information</Text>
              <View style={styles.infoGrid}>
                <View style={styles.infoGridItem}>
                  <Text style={styles.infoLabel}>CSJ</Text>
                  <Text style={styles.infoValue}>{props['CSJ'] || props['CCSJ'] || '-'}</Text>
                </View>
                <View style={styles.infoGridItem}>
                  <Text style={styles.infoLabel}>Length</Text>
                  <Text style={styles.infoValue}>{props['Length'] || section.length || '-'}</Text>
                </View>
              </View>
              <View style={styles.infoGrid}>
                <View style={styles.infoGridItem}>
                  <Text style={styles.infoLabel}>Construction Year</Text>
                  <Text style={styles.infoValue}>{props['Construction Year'] || props['Const Year'] || fullSectionData?.intConstructionYear || section.constructionYear || '-'}</Text>
                </View>
                <View style={styles.infoGridItem}>
                  <Text style={styles.infoLabel}>Begin RM</Text>
                  <Text style={styles.infoValue}>{props['Begin RM'] || props['BRM'] || section.beginRM || '-'}</Text>
                </View>
              </View>
              <InfoRow label="End RM" value={props['End RM'] || props['ERM'] || section.endRM} />
            </View>

            {/* Map Button */}
            {section.latitude && section.longitude && (
              <TouchableOpacity style={styles.mapButton} onPress={openInMaps}>
                <Ionicons name="location" size={18} color="#fff" />
                <Text style={styles.mapButtonText}>View on Map</Text>
              </TouchableOpacity>
            )}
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
          <View style={[styles.accordionContent, { borderTopColor: theme.border }]}>
            {(loadingSurvey || loadingImages) ? (
              <ActivityIndicator size="small" color="#2563eb" />
            ) : (
              <>
                {/* Deflection Data - Survey History */}
                {surveyData?.Deflection && surveyData.Deflection.length > 0 && (
                  <View style={styles.chartSection}>
                    <Text style={[styles.chartTitle, { color: theme.text }]}>Deflection Data</Text>
                    
                    {(() => {
                      const deflData = surveyData!.Deflection!;
                      const SUMMER_COLORS = ['#FF6B35', '#FF8C42', '#FFA552', '#FFB562', '#FFC672', '#FFD482'];
                      const WINTER_COLORS = ['#1E88E5', '#2196F3', '#26A69A', '#4DB6AC', '#42A5F5', '#64B5F6'];
                      const OTHER_COLORS  = ['#757575', '#9E9E9E', '#BDBDBD', '#888888'];
                      
                      const getKeySeason = (key: string) => {
                        const lower = key.toLowerCase();
                        if (lower.includes('summer')) return 'summer';
                        if (lower.includes('winter')) return 'winter';
                        return 'other';
                      };
                      
                      const formatDeflKey = (key: string) => {
                        const yearMatch = key.match(/\d{4}/);
                        const yr = yearMatch ? yearMatch[0].slice(-2) : '';
                        const season = getKeySeason(key);
                        const label = season === 'summer' ? 'Summer' : season === 'winter' ? 'Winter' : key;
                        return yr ? `${label}_${yr}` : label;
                      };
                      
                      const allKeys = Array.from(new Set(
                        deflData.flatMap((item: any) => Object.keys(item))
                      )).filter(k => k !== 'DMI');
                      
                      const summerKeys = allKeys.filter(k => getKeySeason(k) === 'summer');
                      const winterKeys = allKeys.filter(k => getKeySeason(k) === 'winter');
                      const otherKeys  = allKeys.filter(k => getKeySeason(k) === 'other');
                      
                      const allGrouped = [
                        ...summerKeys.map((k, i) => ({ key: k, color: SUMMER_COLORS[i % SUMMER_COLORS.length] })),
                        ...winterKeys.map((k, i) => ({ key: k, color: WINTER_COLORS[i % WINTER_COLORS.length] })),
                        ...otherKeys.map((k, i)  => ({ key: k, color: OTHER_COLORS[i  % OTHER_COLORS.length] })),
                      ];
                      
                      const labels = deflData.map(d => String(d.DMI));
                      const datasets = allGrouped.map(({ key, color }) => ({
                        data: deflData.map((d, i) => {
                          const val = d[key];
                          if (val !== undefined && val !== null && val !== '') return Number(val);
                          const prev = i > 0 ? deflData[i-1][key] : null;
                          const next = i < deflData.length - 1 ? deflData[i+1][key] : null;
                          if (prev && next) return (Number(prev) + Number(next)) / 2;
                          if (prev) return Number(prev);
                          if (next) return Number(next);
                          return 0;
                        }),
                        color: () => color,
                        strokeWidth: 2,
                      }));
                      
                      const getAvgCard = (key: string, idx: number, palette: string[]) => {
                        const values = deflData.map(d => Number(d[key]) || 0).filter(v => v > 0);
                        const avg = values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : 0;
                        return { label: formatDeflKey(key), color: palette[idx % palette.length], avg };
                      };
                      
                      return (
                        <>
                          <Text style={styles.chartSubtitle}>
                            {allKeys.length} surveys · {deflData.length} DMI points
                          </Text>
                          
                          <View style={styles.legendContainer}>
                            {allGrouped.map(({ key, color }) => (
                              <View key={key} style={styles.legendItem}>
                                <View style={[styles.legendDot, { backgroundColor: color }]} />
                                <Text style={[styles.legendText, { color: theme.textSecondary }]}>{formatDeflKey(key)}</Text>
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
                                    propsForDots: { r: '3' },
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
                          
                          {/* Summer Seasons */}
                          {summerKeys.length > 0 && (
                            <View style={{ marginTop: 12 }}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: '#FF6B35' }} />
                                <Text style={{ fontWeight: '600', fontSize: 13, color: theme.text }}>Summer Seasons</Text>
                              </View>
                              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                                {summerKeys.map((key, i) => {
                                  const { label, color, avg } = getAvgCard(key, i, SUMMER_COLORS);
                                  return (
                                    <View key={key} style={{ backgroundColor: '#FFF5F0', borderWidth: 1, borderColor: '#FFD0B5', borderRadius: 8, padding: 10, minWidth: 80 }}>
                                      <Text style={{ fontSize: 11, fontWeight: '600', color }}>{label}</Text>
                                      <Text style={{ fontSize: 11, color: '#6b7280' }}>(Avg)</Text>
                                      <Text style={{ fontSize: 16, fontWeight: '700', color: '#111827', marginTop: 2 }}>{avg.toFixed(2)}</Text>
                                    </View>
                                  );
                                })}
                              </View>
                            </View>
                          )}
                          
                          {/* Winter Seasons */}
                          {winterKeys.length > 0 && (
                            <View style={{ marginTop: 12 }}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: '#1E88E5' }} />
                                <Text style={{ fontWeight: '600', fontSize: 13, color: theme.text }}>Winter Seasons</Text>
                              </View>
                              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                                {winterKeys.map((key, i) => {
                                  const { label, color, avg } = getAvgCard(key, i, WINTER_COLORS);
                                  return (
                                    <View key={key} style={{ backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', borderRadius: 8, padding: 10, minWidth: 80 }}>
                                      <Text style={{ fontSize: 11, fontWeight: '600', color }}>{label}</Text>
                                      <Text style={{ fontSize: 11, color: '#6b7280' }}>(Avg)</Text>
                                      <Text style={{ fontSize: 16, fontWeight: '700', color: '#111827', marginTop: 2 }}>{avg.toFixed(2)}</Text>
                                    </View>
                                  );
                                })}
                              </View>
                            </View>
                          )}
                          
                          {/* Other Data */}
                          {otherKeys.length > 0 && (
                            <View style={{ marginTop: 12 }}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: '#757575' }} />
                                <Text style={{ fontWeight: '600', fontSize: 13, color: theme.text }}>Other Data</Text>
                              </View>
                              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                                {otherKeys.map((key, i) => {
                                  const { label, color, avg } = getAvgCard(key, i, OTHER_COLORS);
                                  return (
                                    <View key={key} style={{ backgroundColor: '#F9FAFB', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 8, padding: 10, minWidth: 80 }}>
                                      <Text style={{ fontSize: 11, fontWeight: '600', color }}>{label}</Text>
                                      <Text style={{ fontSize: 11, color: '#6b7280' }}>(Avg)</Text>
                                      <Text style={{ fontSize: 16, fontWeight: '700', color: '#111827', marginTop: 2 }}>{avg.toFixed(2)}</Text>
                                    </View>
                                  );
                                })}
                              </View>
                            </View>
                          )}
                        </>
                      );
                    })()}
                  </View>
                )}

                {/* LTE by Crack Spacing - Bar Chart */}
                {surveyData?.LTE && surveyData.LTE.some(d => isNumberLike(d.S) || isNumberLike(d.M) || isNumberLike(d.L)) && (
                  <View style={styles.chartSection}>
                    <Text style={styles.chartTitle}>LTE by Crack Spacing</Text>
                    <View style={styles.legendRow}>
                      <View style={styles.legendItem}>
                        <View style={[styles.legendDot, { backgroundColor: '#4CAF50' }]} />
                        <Text style={styles.legendText}>Small</Text>
                      </View>
                      <View style={styles.legendItem}>
                        <View style={[styles.legendDot, { backgroundColor: '#FF9800' }]} />
                        <Text style={styles.legendText}>Medium</Text>
                      </View>
                      <View style={styles.legendItem}>
                        <View style={[styles.legendDot, { backgroundColor: '#E53935' }]} />
                        <Text style={styles.legendText}>Large</Text>
                      </View>
                    </View>
                    
                    {(() => {
                      const lteData = surveyData!.LTE!;
                      const labels = lteData.map(d => String(d.Year));
                      const smallData = lteData.map(d => isNumberLike(d.S) ? Number(d.S) : 0);
                      const mediumData = lteData.map(d => isNumberLike(d.M) ? Number(d.M) : 0);
                      const largeData = lteData.map(d => isNumberLike(d.L) ? Number(d.L) : 0);
                      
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
                          yAxisSuffix="%"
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
                          <Text style={[styles.tableCell, { color: '#4CAF50', fontWeight: '600' }]}>{typeof row.S === 'number' ? row.S.toFixed(2) : '-'}</Text>
                          <Text style={[styles.tableCell, { color: '#FF9800', fontWeight: '600' }]}>{typeof row.M === 'number' ? row.M.toFixed(2) : '-'}</Text>
                          <Text style={[styles.tableCell, { color: '#E53935', fontWeight: '600' }]}>{typeof row.L === 'number' ? row.L.toFixed(2) : '-'}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                )}

                {/* LTE by Season - Bar Chart */}
                {surveyData?.LTE && surveyData.LTE.some(d => isNumberLike(d.Winter) || isNumberLike(d.Summer)) && (
                  <View style={styles.chartSection}>
                    <Text style={styles.chartTitle}>LTE by Season</Text>
                    <View style={styles.legendRow}>
                      <View style={styles.legendItem}>
                        <View style={[styles.legendDot, { backgroundColor: '#1565C0' }]} />
                        <Text style={styles.legendText}>Winter</Text>
                      </View>
                      <View style={styles.legendItem}>
                        <View style={[styles.legendDot, { backgroundColor: '#FF3D00' }]} />
                        <Text style={styles.legendText}>Summer</Text>
                      </View>
                    </View>
                    
                    {(() => {
                      const lteData = surveyData!.LTE!;
                      const labels = lteData.map(d => String(d.Year));
                      const winterData = lteData.map(d => isNumberLike(d.Winter) ? Number(d.Winter) : 0);
                      const summerData = lteData.map(d => isNumberLike(d.Summer) ? Number(d.Summer) : 0);
                      
                      return (
                        <GroupedBarChart
                          labels={labels}
                          datasets={[
                            { data: winterData, color: '#1565C0', label: 'Winter' },
                            { data: summerData, color: '#FF3D00', label: 'Summer' },
                          ]}
                          width={Math.max(screenWidth, labels.length * 70)}
                          height={280}
                          yAxisSuffix="%"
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
                          <Text style={[styles.tableCell, { color: '#1565C0', fontWeight: '600' }]}>{typeof row.Winter === 'number' ? row.Winter.toFixed(2) : '-'}</Text>
                          <Text style={[styles.tableCell, { color: '#FF3D00', fontWeight: '600' }]}>{typeof row.Summer === 'number' ? row.Summer.toFixed(2) : '-'}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                )}

                {/* Survey Images */}
                {Object.keys(groupedImages).length > 0 && (
                  <View style={styles.imageSection}>
                    <Text style={styles.imageSectionTitle}>Survey Images</Text>
                    {Object.entries(groupedImages)
                      .sort((a, b) => new Date(b[0]).getTime() - new Date(a[0]).getTime())
                      .map(([date, images]) => (
                        <View key={date} style={styles.imageGroup}>
                          <Text style={styles.imageGroupDate}>{formatDate(date)}</Text>
                          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.imageScrollView}>
                            {images.map((imagePath, idx) => {
                              const fullUrl = imagePath.startsWith('http') ? imagePath : `${PROXY_URL}${imagePath}`;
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

                {/* Empty state if no data */}
                {!hasSurveyContent && (
                  <View style={styles.emptyState}>
                    <Ionicons name="analytics-outline" size={40} color="#9ca3af" />
                    <Text style={styles.emptyText}>No survey data available</Text>
                    <Text style={styles.emptySubtext}>Survey data will be displayed here when available</Text>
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
            <ScrollView horizontal pagingEnabled ref={scrollRef} showsHorizontalScrollIndicator={false}>
              {allImages.map((url, i) => (
                <View key={i} style={{ width: windowWidth, justifyContent: 'center', alignItems: 'center' }}>
                  <Image source={{ uri: url }} style={[styles.fullImage, { width: windowWidth, height: windowHeight * 0.8 }]} resizeMode="contain" />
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
          <View style={[styles.accordionContent, { borderTopColor: theme.border }]}>
            {loadingReports ? (
              <ActivityIndicator size="small" color="#2563eb" />
            ) : reports.length > 0 ? (
              <>
                <Text style={[styles.availableReports, { color: theme.text }]}>Available Reports</Text>
                {reports.map((report, idx) => (
                  <View key={idx} style={[styles.reportCard, { backgroundColor: theme.background, borderColor: theme.border }]}>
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
                <Text style={styles.emptyReportsText}>No reports available for this category</Text>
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
    marginTop: 12,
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
    alignItems: 'center',
    position: 'relative',
  },
  categoryBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginBottom: 12,
  },
  categoryText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '500',
  },
  sectionId: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  closeButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  accordionContainer: {
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
    overflow: 'hidden',
    elevation: 2,
  },
  accordionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  accordionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  accordionTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  accordionContent: {
    padding: 16,
    paddingTop: 0,
    borderTopWidth: 1,
  },
  infoGroup: {
    marginTop: 16,
  },
  infoGroupTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2563eb',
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
    paddingVertical: 8,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  infoLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginBottom: 4,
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
    borderRadius: 10,
    marginTop: 16,
    gap: 8,
  },
  mapButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#6b7280',
    marginTop: 12,
  },
  emptySubtext: {
    fontSize: 13,
    color: '#9ca3af',
    marginTop: 4,
    textAlign: 'center',
  },
  bottomPadding: {
    height: 32,
  },
  // Chart styles
  chartSection: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  chartTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 12,
  },
  chartSubtitle: {
    fontSize: 12,
    color: '#6b7280',
    marginBottom: 8,
  },
  chartStyle: {
    borderRadius: 8,
    paddingRight: 34,
  },
  axisContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    marginTop: 8,
  },
  yAxisColumn: {
    width: 40,
    alignItems: 'center',
    justifyContent: 'center',
    paddingRight: 8,
  },
  yAxisLabel: {
    transform: [{ rotate: '-90deg' }],
    fontSize: 13,
    color: '#374151',
    fontWeight: '600',
    width: 140,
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
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    marginBottom: 12,
  },
  legendContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 12,
    color: '#6b7280',
  },
  dataTable: {
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    overflow: 'hidden',
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#f9fafb',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  tableCell: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    fontSize: 13,
    textAlign: 'center',
    color: '#374151',
  },
  tableHeaderText: {
    fontWeight: '600',
    color: '#1f2937',
  },
  deflectionSummary: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 16,
    gap: 12,
  },
  deflectionItem: {
    backgroundColor: '#f9fafb',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    minWidth: 80,
  },
  deflectionLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 2,
  },
  deflectionValue: {
    fontSize: 12,
    color: '#374151',
  },
  // Survey Images styles
  imageSection: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  imageSectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#2563eb',
    marginBottom: 12,
  },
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
  // Report styles
  availableReports: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  reportCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
  },
  reportTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 12,
    lineHeight: 22,
  },
  reportMeta: {
    marginBottom: 12,
  },
  reportMetaText: {
    fontSize: 13,
    marginBottom: 6,
    lineHeight: 18,
  },
  reportMetaLabel: {
    fontWeight: '600',
  },
  viewReportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563eb',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    gap: 8,
  },
  viewReportText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  emptyReports: {
    alignItems: 'center',
    padding: 24,
  },
  emptyReportsText: {
    marginTop: 12,
    fontSize: 14,
    color: '#9ca3af',
    textAlign: 'center',
  },
});
