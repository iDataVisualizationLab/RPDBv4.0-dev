import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Condition score categories and colors
const CONDITION_CATEGORIES = [
  { key: 'veryGood', label: 'Very Good', range: '90-100', color: '#15803d', min: 90, max: 100 },
  { key: 'good', label: 'Good', range: '70-89', color: '#22c55e', min: 70, max: 89 },
  { key: 'fair', label: 'Fair', range: '50-69', color: '#eab308', min: 50, max: 69 },
  { key: 'poor', label: 'Poor', range: '35-49', color: '#f97316', min: 35, max: 49 },
  { key: 'veryPoor', label: 'Very Poor', range: '1-34', color: '#ef4444', min: 1, max: 34 },
  { key: 'invalid', label: 'Invalid', range: '0', color: '#9ca3af', min: -Infinity, max: 0 },
];

interface HighwayStats {
  totalSections: number;
  totalMiles: number;
  categories: {
    [key: string]: { count: number; miles: number; percentage: number };
  };
}

interface Props {
  highway: string;
  county: string;
  year: number;
  visible: boolean;
  onClose: () => void;
  inline?: boolean;
}

export default function HighwayDetailSheet({ highway, county, year, visible, onClose, inline = false }: Props) {
  const { width: SCREEN_WIDTH } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<HighwayStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible && highway) {
      fetchHighwayData();
    }
  }, [visible, highway, county, year]);

  const fetchHighwayData = async () => {
    setLoading(true);
    setError(null);
    
    try {
      // Fetch the GeoJSON for the selected year - using GitHub Pages URL
      const url = `https://idatavisualizationlab.github.io/RPDBv3.6/files/results_dfo_highway/pmis_lines_${year}.geojson`;
      const response = await fetch(url);
      const data = await response.json();
      
      // Filter features by highway and county
      const normalizedHighway = highway.toUpperCase().replace(/\s+/g, '');
      const features = data.features.filter((f: any) => {
        const hwId = (f.properties?.TX_SIGNED_HIGHWAY_RDBD_ID || '').toUpperCase().replace(/\s+/g, '');
        // Match highway ID (e.g., IH0027L, IH0027R, IH0027K, etc.)
        const hwMatch = hwId.startsWith(normalizedHighway.substring(0, normalizedHighway.length - 1)) ||
                        hwId.includes(normalizedHighway);
        
        // If county specified, also filter by county (would need county data in GeoJSON)
        // For now, just match by highway
        return hwMatch;
      });

      if (features.length === 0) {
        setError(`No PMIS data found for ${highway}`);
        setLoading(false);
        return;
      }

      // Calculate statistics
      const categoryCounts: { [key: string]: { count: number; miles: number } } = {};
      CONDITION_CATEGORIES.forEach(cat => {
        categoryCounts[cat.key] = { count: 0, miles: 0 };
      });

      let totalMiles = 0;
      features.forEach((f: any) => {
        const score = f.properties?.TX_CONDITION_SCORE || 0;
        // Estimate segment length (0.5 miles average per segment)
        const segmentMiles = 0.5;
        totalMiles += segmentMiles;

        // Categorize
        for (const cat of CONDITION_CATEGORIES) {
          if (score >= cat.min && (cat.max === 100 ? score <= cat.max : score < cat.max + 1)) {
            categoryCounts[cat.key].count++;
            categoryCounts[cat.key].miles += segmentMiles;
            break;
          }
        }
      });

      // Calculate percentages
      const categories: HighwayStats['categories'] = {};
      CONDITION_CATEGORIES.forEach(cat => {
        const catData = categoryCounts[cat.key];
        categories[cat.key] = {
          count: catData.count,
          miles: catData.miles,
          percentage: totalMiles > 0 ? (catData.miles / totalMiles) * 100 : 0,
        };
      });

      setStats({
        totalSections: features.length,
        totalMiles: totalMiles,
        categories,
      });
      setLoading(false);
    } catch (err) {
      console.error('Error fetching highway data:', err);
      setError('Failed to load highway data');
      setLoading(false);
    }
  };

  if (!visible) return null;

  // Inline mode - render content directly without wrapper
  if (inline) {
    return (
      <View style={styles.inlineContainer}>
        {loading ? (
          <View style={styles.inlineLoadingContainer}>
            <ActivityIndicator size="large" color="#3b82f6" />
            <Text style={styles.loadingText}>Loading PMIS data...</Text>
          </View>
        ) : error ? (
          <View style={styles.inlineErrorContainer}>
            <Ionicons name="alert-circle" size={36} color="#ef4444" />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : stats ? (
          <>
            {/* Summary Stats */}
            <View style={styles.inlineSummaryRow}>
              <View style={styles.inlineSummaryItem}>
                <Text style={styles.inlineSummaryValue}>{stats.totalSections}</Text>
                <Text style={styles.inlineSummaryLabel}>Sections</Text>
              </View>
              <View style={styles.inlineSummaryItem}>
                <Text style={styles.inlineSummaryValue}>{stats.totalMiles.toFixed(1)}</Text>
                <Text style={styles.inlineSummaryLabel}>Miles</Text>
              </View>
            </View>

            {/* Condition Breakdown */}
            <View style={styles.inlineBreakdownContainer}>
              {CONDITION_CATEGORIES.map((cat) => {
                const catStats = stats.categories[cat.key];
                if (catStats.percentage === 0) return null;
                return (
                  <View key={cat.key} style={styles.inlineCategoryRow}>
                    <View style={styles.categoryLeft}>
                      <View style={[styles.colorDot, { backgroundColor: cat.color }]} />
                      <Text style={styles.inlineCategoryLabel}>{cat.label}</Text>
                    </View>
                    <View style={styles.categoryRight}>
                      <Text style={styles.inlineCategoryPercentage}>
                        {catStats.percentage.toFixed(1)}%
                      </Text>
                      <Text style={styles.inlineCategoryMiles}>
                        {catStats.miles.toFixed(1)} mi
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>

            {/* Visual Bar Chart */}
            <View style={styles.inlineBarChartContainer}>
              <View style={styles.inlineBarChart}>
                {CONDITION_CATEGORIES.map((cat) => {
                  const catStats = stats.categories[cat.key];
                  const width = Math.max(catStats.percentage, 0);
                  if (width === 0) return null;
                  return (
                    <View
                      key={cat.key}
                      style={[
                        styles.barSegment,
                        { backgroundColor: cat.color, flex: width },
                      ]}
                    />
                  );
                })}
              </View>
            </View>
          </>
        ) : null}
      </View>
    );
  }

  return (
    <View style={[styles.container, { width: SCREEN_WIDTH * 0.88 }]}>
      <BlurView intensity={95} tint="dark" style={styles.blurContainer}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.title}>{highway} Condition Score</Text>
            <Text style={styles.subtitle}>{county ? `${county} County` : 'All Counties'}</Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Text style={styles.closeText}>Close</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#3b82f6" />
            <Text style={styles.loadingText}>Loading PMIS data...</Text>
          </View>
        ) : error ? (
          <View style={styles.errorContainer}>
            <Ionicons name="alert-circle" size={48} color="#ef4444" />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : stats ? (
          <ScrollView 
            style={styles.content} 
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
          >
            {/* Summary Stats */}
            <View style={styles.summaryRow}>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Total Sections</Text>
                <Text style={styles.summaryValue}>{stats.totalSections}</Text>
              </View>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Total Miles</Text>
                <Text style={styles.summaryValue}>{stats.totalMiles.toFixed(1)}</Text>
              </View>
            </View>

            {/* Condition Breakdown */}
            <View style={styles.breakdownContainer}>
              {CONDITION_CATEGORIES.map((cat) => {
                const catStats = stats.categories[cat.key];
                return (
                  <View key={cat.key} style={styles.categoryRow}>
                    <View style={styles.categoryLeft}>
                      <View style={[styles.colorDot, { backgroundColor: cat.color }]} />
                      <Text style={styles.categoryLabel}>{cat.label} ({cat.range})</Text>
                    </View>
                    <View style={styles.categoryRight}>
                      <Text style={styles.categoryPercentage}>
                        {catStats.percentage.toFixed(1)}%
                      </Text>
                      <Text style={styles.categoryMiles}>
                        ({catStats.miles.toFixed(1)} mi)
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>

            {/* Visual Bar Chart */}
            <View style={styles.barChartContainer}>
              <Text style={styles.barChartTitle}>Condition Distribution</Text>
              <View style={styles.barChart}>
                {CONDITION_CATEGORIES.map((cat) => {
                  const catStats = stats.categories[cat.key];
                  const width = Math.max(catStats.percentage, 0);
                  if (width === 0) return null;
                  return (
                    <View
                      key={cat.key}
                      style={[
                        styles.barSegment,
                        { backgroundColor: cat.color, flex: width },
                      ]}
                    />
                  );
                })}
              </View>
            </View>

            {/* Year indicator */}
            <Text style={styles.yearText}>Data Year: {year}</Text>
          </ScrollView>
        ) : null}
      </BlurView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    maxWidth: 360,
    zIndex: 1000,
  },
  blurContainer: {
    flex: 1,
    backgroundColor: 'rgba(30, 30, 32, 0.95)',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: 20,
    paddingTop: 60,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  headerLeft: {
    flex: 1,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
  },
  subtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 4,
  },
  closeButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  closeText: {
    fontSize: 16,
    color: '#3b82f6',
    fontWeight: '500',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: 'rgba(255,255,255,0.6)',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    marginTop: 12,
    fontSize: 14,
    color: '#ef4444',
    textAlign: 'center',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 24,
  },
  summaryItem: {
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.6)',
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: 28,
    fontWeight: '700',
    color: '#fff',
  },
  breakdownContainer: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  categoryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  categoryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  colorDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 10,
    flexShrink: 0,
  },
  categoryLabel: {
    fontSize: 13,
    color: '#fff',
    flexShrink: 1,
  },
  categoryRight: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
  },
  categoryPercentage: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    minWidth: 45,
    textAlign: 'right',
  },
  categoryMiles: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.5)',
    marginLeft: 6,
    minWidth: 60,
  },
  barChartContainer: {
    marginBottom: 20,
  },
  barChartTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 10,
  },
  barChart: {
    flexDirection: 'row',
    height: 24,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  barSegment: {
    height: '100%',
  },
  yearText: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.4)',
    textAlign: 'center',
    marginTop: 10,
    marginBottom: 20,
  },
  // Inline mode styles
  inlineContainer: {
    paddingTop: 8,
  },
  inlineHeader: {
    marginBottom: 16,
  },
  inlineTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#fff',
  },
  inlineSubtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 4,
  },
  inlineLoadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  inlineErrorContainer: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  inlineSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 20,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 12,
    paddingVertical: 16,
  },
  inlineSummaryItem: {
    alignItems: 'center',
  },
  inlineSummaryValue: {
    fontSize: 32,
    fontWeight: '700',
    color: '#fff',
  },
  inlineSummaryLabel: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 2,
  },
  inlineBreakdownContainer: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  inlineCategoryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  inlineCategoryLabel: {
    fontSize: 14,
    color: '#fff',
  },
  inlineCategoryPercentage: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
    minWidth: 50,
    textAlign: 'right',
  },
  inlineCategoryMiles: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.5)',
    marginLeft: 8,
    minWidth: 50,
  },
  inlineBarChartContainer: {
    marginTop: 8,
  },
  inlineBarChart: {
    flexDirection: 'row',
    height: 20,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
});
