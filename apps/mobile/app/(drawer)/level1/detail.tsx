import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState, useEffect, useMemo, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking, ActivityIndicator, useWindowDimensions, Image, Modal, TouchableWithoutFeedback } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Section, PROXY_URL, API_BASE } from '@/services/sectionsApi';
import { authFetch } from '@/services/api';
import { LineChart } from 'react-native-chart-kit';
import GroupedBarChart from '@/components/GroupedBarChart';
import { useMap } from '@/context/MapContext';

// Format GPS coordinates to 4 decimal places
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

const formatConstructionDate = (dateValue: string | null | undefined, precision?: string | null): string => {
  if (!dateValue) return '';
  const [year, month, day] = dateValue.split('-');
  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];
  const monthIndex = month ? parseInt(month, 10) - 1 : -1;
  const monthText = monthIndex >= 0 && monthIndex < 12 ? monthNames[monthIndex] : month;
  switch (precision) {
    case 'Y': return year;
    case 'M': return `${monthText} ${year}`;
    case 'D': return `${monthText} ${parseInt(day, 10)}, ${year}`;
    default: return year || dateValue;
  }
};

const parseJsonArray = (val: any): any[] => {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  if (typeof val === 'string') { try { return JSON.parse(val); } catch { return []; } }
  return [];
};

/** Parse GPS from WKT geometry string (same logic as web's ViewOnGoogleMap).
 * Returns { start: "lat, lng", end: "lat, lng" } from the first and last coordinate pair. */
const parseGPSFromWKT = (wkt: string | null | undefined): { start: string; end: string } | null => {
  if (!wkt) return null;
  const nums = wkt.match(/-?\d+\.?\d*/g);
  if (!nums || nums.length < 2) return null;
  // WKT coords are [lng lat ...], pairs of 2
  const pairs: [number, number][] = [];
  for (let i = 0; i + 1 < nums.length; i += 2) {
    const lng = Number(nums[i]), lat = Number(nums[i + 1]);
    if (Number.isFinite(lat) && Number.isFinite(lng)) pairs.push([lat, lng]);
  }
  if (pairs.length === 0) return null;
  const fmt = (p: [number, number]) => `${p[0].toFixed(4)}, ${p[1].toFixed(4)}`;
  return { start: fmt(pairs[0]), end: fmt(pairs[pairs.length - 1]) };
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

const isNumberLike = (v: any) => {
  if (v === null || v === undefined || v === '') return false;
  if (typeof v === 'number' && Number.isFinite(v)) return true;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return true;
  return false;
};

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
    planSets: true,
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
  const [resourceId, setResourceId] = useState<number | null>(null);
  const [fullSectionData, setFullSectionData] = useState<any | null>(null);
  const [sectionDataId, setSectionDataId] = useState<number | null>(null);
  const [planSets, setPlanSets] = useState<any[]>([]);
  const [loadingPlanSets, setLoadingPlanSets] = useState(false);
  const scrollRef = useRef<any>(null);

  // Fetch full section detail from DB — use numeric intId (same as web's selectedPointId)
  useEffect(() => {
    if (!section?.id) return;
    authFetch(`${API_BASE}/db/sections/${section.id}`)
      .then(res => res.json())
      .then(json => {
        const full = json?.data ?? json;
        setResourceId(full?.ResourceId ?? null);
        setSectionDataId(full?.intId ?? null);
        setFullSectionData(full ?? null);
      })
      .catch(() => {});
  }, [section?.id]);

  // Fetch Plan Sets once sectionDataId + resourceId are available
  useEffect(() => {
    if (!sectionDataId || !resourceId) return;
    setLoadingPlanSets(true);
    authFetch(`${API_BASE}/db/section-data/${sectionDataId}/assets?asset_type_code=PLANSET&resource_id=${resourceId}&include_inactive=false`)
      .then(r => r.json())
      .then(json => {
        const rows = json?.data ?? json ?? [];
        setPlanSets(Array.isArray(rows) ? rows : []);
      })
      .catch(() => setPlanSets([]))
      .finally(() => setLoadingPlanSets(false));
  }, [sectionDataId, resourceId]);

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
      .flatMap(([date, imgs]) => imgs.map(p => p.startsWith('http') ? p : `${PROXY_URL}${p}`));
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

  // Fetch surveys + images + reports from DB once resourceId is known
  useEffect(() => {
    if (!section?.id || resourceId === null) return;

    // ── LTE + Deflection ──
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

    // ── Images ──
    setLoadingImages(true);
    authFetch(`${API_BASE}/db/sections/${section.id}/survey_images?resource_id=${resourceId}`)
      .then(r => r.json())
      .then(json => {
        const rows: any[] = json?.data ?? json ?? [];
        setSurveyImages(rows.map(r => ({ Date: r.datDate || '', Path: r.strUrlPath || '' })));
      })
      .catch(e => console.error('Error fetching images:', e))
      .finally(() => setLoadingImages(false));

    // ── Reports ──
    setLoadingReports(true);
    authFetch(`${API_BASE}/db/assets/by-resource/${resourceId}?asset_type_code=REPORT`)
      .then(r => r.json())
      .then(json => {
        const rows: any[] = json?.data ?? json ?? [];
        setReports(rows.map(r => ({
          ID: String(r.intId || ''),
          Title: r.strName || 'Untitled',
          'Research Project Number': r.strResearchProject,
          Authors: r.strAuthors,
          Date: r.datAssetDate,
          'Performing Organization': r.strOrganization,
          Link: r.strFilePath || r.strUrlPath,
          Image: r.strImgPath,
        })));
      })
      .catch(e => console.error('Error fetching reports:', e))
      .finally(() => setLoadingReports(false));
  }, [section?.id, resourceId]);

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
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>County</Text>
                  <Text style={[styles.infoValue, { color: theme.text }]}>{fullSectionData?.CountyName || props['County'] || section.county}</Text>
                </View>
                <View style={styles.infoGridItem}>
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>District</Text>
                  <Text style={[styles.infoValue, { color: theme.text }]}>{fullSectionData?.DistrictName || props['District'] || props['DIST'] || section.district}</Text>
                </View>
              </View>
              <View style={styles.infoGrid}>
                <View style={styles.infoGridItem}>
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>Highway</Text>
                  <Text style={[styles.infoValue, { color: theme.text }]}>{fullSectionData?.HighwayName || props['Highway'] || section.highway}</Text>
                </View>
                <View style={styles.infoGridItem}>
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>Direction</Text>
                  <Text style={[styles.infoValue, { color: theme.text }]}>{fullSectionData?.DirectionName || props['Direction'] || section.direction}</Text>
                </View>
              </View>
              {/* GPS — try API string fields then parse from WKT geometry */}
              {(() => {
                const wkt = parseGPSFromWKT(fullSectionData?.GeoWKT);
                const startVal =
                  formatGPS(fullSectionData?.GPS_Start) ||
                  formatGPS(props['GPS (Start)']) ||
                  (wkt ? wkt.start : undefined) ||
                  (section.latitude ? `${section.latitude.toFixed(4)}, ${section.longitude.toFixed(4)}` : undefined);
                const endVal =
                  formatGPS(fullSectionData?.GPS_End) ||
                  formatGPS(props['GPS (End)']) ||
                  (wkt ? wkt.end : undefined);
                return (
                  <>
                    <InfoRow label="GPS (Start)" value={startVal} />
                    <InfoRow label="GPS (End)" value={endVal} />
                  </>
                );
              })()}
            </View>

            {/* Construction Information */}
            <View style={styles.infoGroup}>
              <Text style={[styles.infoGroupTitle, { color: theme.text }]}>Construction Information</Text>
              {(() => {
                const constrDate = formatConstructionDate(fullSectionData?.datConstructionDate, fullSectionData?.chrConstructionDatePrecision);
                const fallbackYear = props['Construction Year'] || fullSectionData?.intConstructionYear || section.constructionYear;
                const displayDate = constrDate || (fallbackYear ? String(fallbackYear) : undefined);
                return <InfoRow label="Construction Date" value={displayDate} />;
              })()}
              <View style={styles.infoGrid}>
                <View style={styles.infoGridItem}>
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>Number of Lanes</Text>
                  <Text style={[styles.infoValue, { color: theme.text }]}>{String(fullSectionData?.intNoOfLanes ?? props['No of Lanes'] ?? '—')}</Text>
                </View>
                <View style={styles.infoGridItem}>
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>Surveyed Lane</Text>
                  <Text style={[styles.infoValue, { color: theme.text }]}>{fullSectionData?.strSurveyedLane || props['Surveyed Lane'] || '—'}</Text>
                </View>
              </View>
              <View style={styles.infoGrid}>
                <View style={styles.infoGridItem}>
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>Vertical Alignment</Text>
                  <Text style={[styles.infoValue, { color: theme.text }]}>{fullSectionData?.strVerticalAlignment || props['Vertical Alignment'] || '—'}</Text>
                </View>
                <View style={styles.infoGridItem}>
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>Horizontal Alignment</Text>
                  <Text style={[styles.infoValue, { color: theme.text }]}>{fullSectionData?.strHorizontalAlignment || props['Horizontal Alignment'] || '—'}</Text>
                </View>
              </View>
            </View>

            {/* Condition & Materials */}
            {(() => {
              const aggregates = parseJsonArray(fullSectionData?.AggregateTypes);
              const distresses = parseJsonArray(fullSectionData?.DistressTypes);
              if (!fullSectionData) return null;
              return (
                <View style={styles.infoGroup}>
                  <Text style={[styles.infoGroupTitle, { color: theme.text }]}>Condition &amp; Materials</Text>
                  <View style={styles.infoRow}>
                    <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>Aggregate Type</Text>
                    <View style={{ flex: 1, alignItems: 'flex-end' }}>
                      {aggregates.length > 0
                        ? aggregates.map((a: any, i: number) => (
                            <Text key={i} style={[styles.infoValue, { color: theme.text }]}>• {a.strName || a.Name || String(a)}</Text>
                          ))
                        : <Text style={[styles.infoValue, { color: theme.text }]}>—</Text>
                      }
                    </View>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>Distress Type</Text>
                    <View style={{ flex: 1, alignItems: 'flex-end' }}>
                      {distresses.length > 0
                        ? distresses.map((d: any, i: number) => (
                            <Text key={i} style={[styles.infoValue, { color: theme.text }]}>• {d.strName || d.Name || String(d)}</Text>
                          ))
                        : <Text style={[styles.infoValue, { color: theme.text }]}>—</Text>
                      }
                    </View>
                  </View>
                </View>
              );
            })()}

            {/* Pavement Information Visual — vertical cross-section matching web */}
            <View style={styles.infoGroup}>
              <Text style={[styles.infoGroupTitle, { color: theme.text }]}>Pavement Information</Text>
              {(() => {
                const pavTypes = parseJsonArray(fullSectionData?.PavementTypes);
                const surfaces = parseJsonArray(fullSectionData?.SurfaceTextures);
                const bases = parseJsonArray(fullSectionData?.BaseTypes);
                const subbases = parseJsonArray(fullSectionData?.SubbaseTypes);
                const subgrades = parseJsonArray(fullSectionData?.SubgradeTreat);
                const paveName = pavTypes.length > 0
                  ? pavTypes.map((p: any) => p.strName || p.Name || '').filter(Boolean).join(' + ') || '—'
                  : (fullSectionData?.PavementTypeName || props['Pavement Type'] || section.pavementType || '—');

                const LAYER_SCALE = 5; // px per inch (web uses 8, smaller for mobile)
                const MIN_LAYER_H = 40; // minimum height so thin/unknown layers are visible

                const layerGroups = [
                  { id: 'surface', name: 'Surface', color: '#1da1f2', items: surfaces },
                  { id: 'base', name: 'Base', color: '#7e3ace', items: bases },
                  { id: 'subbase', name: 'Subbase', color: '#4caf50', items: subbases },
                  { id: 'subgrade', name: 'Subgrade', color: '#f4b400', items: subgrades },
                ].filter(g => g.items.length > 0);

                // Height helper — keeps center & right columns in sync
                const itemH = (item: any) => {
                  const t = item.Thickness != null ? Number(item.Thickness) : 0;
                  return Math.max(t * LAYER_SCALE, MIN_LAYER_H);
                };
                const groupH = (g: typeof layerGroups[0]) =>
                  g.items.reduce((sum: number, item: any) => sum + itemH(item), 0);

                const allSubLayers = layerGroups.flatMap(g =>
                  g.items.map((item: any) => ({
                    name: item.strName || item.Name || '—',
                    thickness: item.Thickness ?? null,
                    color: g.color,
                    height: itemH(item),
                  }))
                );

                return (
                  <View style={{
                    flexDirection: 'row',
                    borderRadius: 8,
                    overflow: 'hidden',
                    borderWidth: 1,
                    borderColor: '#e5e7eb',
                    minHeight: 72,
                  }}>
                    {/* LEFT — Pavement Type label */}
                    <View style={{
                      width: 105,
                      backgroundColor: '#f1f5f9',
                      borderRightWidth: 1,
                      borderRightColor: '#e5e7eb',
                      justifyContent: 'flex-start',
                      alignItems: 'flex-end',
                      paddingHorizontal: 10,
                      paddingVertical: 10,
                    }}>
                      <Text style={{ fontSize: 9, color: '#94a3b8', fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                        PAVEMENT TYPE
                      </Text>
                      <Text style={{ fontSize: 13, color: '#1e40af', fontWeight: '700', marginTop: 2, textAlign: 'right' }}>
                        {paveName}
                      </Text>
                    </View>

                    {/* CENTER — Layers stacked vertically (cross-section) */}
                    <View style={{ flex: 1 }}>
                      {allSubLayers.length > 0 ? allSubLayers.map((layer, i) => (
                        <View key={i} style={{
                          backgroundColor: layer.color,
                          height: layer.height,
                          justifyContent: 'center',
                          alignItems: 'center',
                          borderTopWidth: i > 0 ? 1 : 0,
                          borderTopColor: 'rgba(255,255,255,0.4)',
                        }}>
                          <Text style={{ fontSize: 11, color: '#fff', fontWeight: '600', textAlign: 'center' }}>
                            {layer.name}
                          </Text>
                          <Text style={{ fontSize: 10, color: 'rgba(255,255,255,0.9)', marginTop: 1 }}>
                            {layer.thickness != null ? `${layer.thickness} in.` : '? in.'}
                          </Text>
                        </View>
                      )) : (
                        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', minHeight: 72 }}>
                          <Text style={{ color: '#94a3b8', fontSize: 13 }}>No layer data</Text>
                        </View>
                      )}
                    </View>

                    {/* RIGHT — Group summaries aligned with center layers */}
                    {layerGroups.length > 0 && (
                      <View style={{
                        width: 90,
                        backgroundColor: '#f9fafb',
                        borderLeftWidth: 1,
                        borderLeftColor: '#e5e7eb',
                      }}>
                        {layerGroups.map((g, i) => {
                          const total = g.items.reduce((sum: number, l: any) => sum + (l.Thickness != null ? Number(l.Thickness) : 0), 0);
                          const allKnown = g.items.every((l: any) => l.Thickness != null);
                          return (
                            <View key={i} style={{
                              height: groupH(g),
                              justifyContent: 'center',
                              paddingHorizontal: 6,
                              borderBottomWidth: i < layerGroups.length - 1 ? 1 : 0,
                              borderBottomColor: '#e5e7eb',
                              flexDirection: 'row',
                              alignItems: 'center',
                            }}>
                              <View style={{
                                width: 3,
                                height: '60%',
                                borderRightWidth: 2,
                                borderTopWidth: 2,
                                borderBottomWidth: 2,
                                borderColor: '#374151',
                                marginRight: 4,
                              }} />
                              <View style={{ flex: 1 }}>
                                <Text style={{ fontSize: 12, fontWeight: '700', color: '#1f2937' }}>{g.name}</Text>
                                <Text style={{ fontSize: 10, color: '#6b7280', marginTop: 1 }}>
                                  {allKnown && total > 0 ? `${total} in.` : '? in.'}
                                </Text>
                              </View>
                            </View>
                          );
                        })}
                      </View>
                    )}
                  </View>
                );
              })()}
            </View>

            {/* Map Button */}
            <TouchableOpacity style={styles.mapButton} onPress={openInMaps}>
              <Ionicons name="location" size={18} color="#fff" />
              <Text style={styles.mapButtonText}>View on Map</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Plan Sets Accordion */}
      <View style={[styles.accordionContainer, { backgroundColor: theme.background }]}>
        <SectionHeader
          icon="documents"
          title="Plan Sets"
          isExpanded={expanded.planSets}
          onToggle={() => toggleSection('planSets')}
          iconColor="#2563eb"
        />

        {expanded.planSets && (
          <View style={styles.accordionContent}>
            {loadingPlanSets ? (
              <ActivityIndicator size="small" color="#2563eb" />
            ) : planSets.length === 0 ? (
              <View style={styles.emptyReports}>
                <Ionicons name="documents-outline" size={40} color="#9ca3af" />
                <Text style={styles.emptyReportsText}>No plan sets available</Text>
              </View>
            ) : (
              <View>
                {/* Table Header */}
                <View style={[styles.tableHeader, { borderRadius: 6, marginBottom: 2 }]}>
                  <Text style={[styles.tableCell, styles.tableHeaderText, { flex: 3 }]}>Name</Text>
                  <Text style={[styles.tableCell, styles.tableHeaderText, { flex: 3 }]}>Construction CSJ</Text>
                  <Text style={[styles.tableCell, styles.tableHeaderText, { flex: 3 }]}>CSJs</Text>
                  <Text style={[styles.tableCell, styles.tableHeaderText, { flex: 2, textAlign: 'right' }]}>Download</Text>
                </View>
                {planSets.map((ps: any, idx: number) => {
                  const csjs: any[] = Array.isArray(ps.CSJs) ? ps.CSJs : [];
                  const constructed = csjs.filter(c => c.blnIsConstructed);
                  const constructedText = constructed.length > 0 ? constructed.map(c => c.strName).join(', ') : '—';
                  const csjText = csjs.length > 0 ? csjs.map(c => c.strName).join(', ') : '—';
                  const downloadUrl = ps.strFilePath ? `${API_BASE}/download-proxy?path=${ps.strFilePath}` : null;
                  return (
                    <View key={idx} style={[styles.tableRow, { borderWidth: 1, borderColor: theme.border, borderRadius: 6, marginBottom: 4, backgroundColor: theme.surface }]}>
                      <Text style={[styles.tableCell, { flex: 3, color: theme.text, fontWeight: '500' }]} numberOfLines={2}>{ps.strName || '—'}</Text>
                      <Text style={[styles.tableCell, { flex: 3, color: theme.text }]} numberOfLines={2}>{constructedText}</Text>
                      <Text style={[styles.tableCell, { flex: 3, color: theme.textSecondary }]} numberOfLines={2}>{csjText}</Text>
                      <View style={{ flex: 2, alignItems: 'flex-end', justifyContent: 'center' }}>
                        {downloadUrl ? (
                          <TouchableOpacity
                            style={{ backgroundColor: '#16a34a', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 5, flexDirection: 'row', alignItems: 'center', gap: 4 }}
                            onPress={() => Linking.openURL(downloadUrl)}
                          >
                            <Ionicons name="download-outline" size={14} color="#fff" />
                            <Text style={{ color: '#fff', fontSize: 12, fontWeight: '600' }}>Download</Text>
                          </TouchableOpacity>
                        ) : (
                          <Text style={{ color: '#9ca3af', fontSize: 12 }}>—</Text>
                        )}
                      </View>
                    </View>
                  );
                })}
              </View>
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
          <View style={styles.accordionContent}>
            {(loadingSurvey || loadingImages) ? (
              <ActivityIndicator size="small" color="#2563eb" />
            ) : (
              <>
                {/* Deflection Data - Survey History */}
                {surveyData?.Deflection && surveyData.Deflection.length > 0 && (
                  <View style={styles.chartSection}>
                    <Text style={[styles.chartTitle, { color: theme.text }]}>Deflection Data</Text>
                    
                    {(() => {
                      try {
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
                      // Sanitize data — ensure no NaN/undefined reaches the chart
                      const safeNum = (v: any): number => {
                        if (v === undefined || v === null || v === '') return 0;
                        const n = Number(v);
                        return Number.isFinite(n) ? n : 0;
                      };
                      const datasets = allGrouped.map(({ key, color }) => ({
                        data: deflData.map((d, i) => {
                          const val = d[key];
                          if (val !== undefined && val !== null && val !== '') return safeNum(val);
                          const prev = i > 0 ? d[key] !== undefined ? safeNum(d[key]) : null : null;
                          const prevVal = i > 0 ? deflData[i-1][key] : null;
                          const nextVal = i < deflData.length - 1 ? deflData[i+1][key] : null;
                          if (prevVal != null && nextVal != null) return (safeNum(prevVal) + safeNum(nextVal)) / 2;
                          if (prevVal != null) return safeNum(prevVal);
                          if (nextVal != null) return safeNum(nextVal);
                          return 0;
                        }),
                        color: (opacity = 1) => color,
                        strokeWidth: 2,
                      }));
                      
                      // Ensure at least one valid dataset for the chart
                      const hasValidData = datasets.some(ds => ds.data.some(v => v > 0));
                      if (!hasValidData) {
                        return <Text style={{ color: '#9ca3af', fontSize: 13, paddingVertical: 8 }}>No deflection measurements found</Text>;
                      }
                      
                      const getAvgCard = (key: string, idx: number, palette: string[]) => {
                        const values = deflData.map(d => safeNum(d[key])).filter(v => v > 0);
                        const avg = values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : 0;
                        return { label: formatDeflKey(key), color: palette[idx % palette.length], avg };
                      };
                      
                      // Limit visible labels on x-axis to avoid crowding
                      const maxLabels = 10;
                      const step = Math.ceil(labels.length / maxLabels);
                      const displayLabels = labels.map((l, i) => i % step === 0 ? l : '');
                      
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
                                    labels: displayLabels,
                                    datasets: datasets,
                                  }}
                                  width={Math.max(screenWidth, labels.length * 30)}
                                  height={280}
                                  yAxisLabel=""
                                  yAxisSuffix=""
                                  fromZero
                                  withShadow={false}
                                  withInnerLines={true}
                                  withDots={datasets.length <= 6}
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
                                    propsForDots: { r: '2' },
                                  }}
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
                      } catch (e) {
                        console.error('Deflection chart render error:', e);
                        return <Text style={{ color: '#ef4444', fontSize: 13, paddingVertical: 8 }}>Error rendering deflection chart</Text>;
                      }
                    })()}
                  </View>
                )}

                {/* LTE by Crack Spacing - Grouped Bar Chart */}
                {surveyData?.LTE && surveyData.LTE.some(d => isNumberLike(d.S) || isNumberLike(d.M) || isNumberLike(d.L)) && (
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
                          <Text style={[styles.tableCell, { color: '#4CAF50', fontWeight: '600' }]}>{isNumberLike(row.S) ? Number(row.S).toFixed(2) : '-'}</Text>
                          <Text style={[styles.tableCell, { color: '#FF9800', fontWeight: '600' }]}>{isNumberLike(row.M) ? Number(row.M).toFixed(2) : '-'}</Text>
                          <Text style={[styles.tableCell, { color: '#E53935', fontWeight: '600' }]}>{isNumberLike(row.L) ? Number(row.L).toFixed(2) : '-'}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                )}

                {/* LTE by Season - Grouped Bar Chart */}
                {surveyData?.LTE && surveyData.LTE.some(d => isNumberLike(d.Winter) || isNumberLike(d.Summer)) && (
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
                          <Text style={[styles.tableCell, { color: '#1565C0', fontWeight: '600' }]}>{isNumberLike(row.Winter) ? Number(row.Winter).toFixed(2) : '-'}</Text>
                          <Text style={[styles.tableCell, { color: '#FF3D00', fontWeight: '600' }]}>{isNumberLike(row.Summer) ? Number(row.Summer).toFixed(2) : '-'}</Text>
                        </View>
                      ))}
                    </View>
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
