import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Animated,
} from 'react-native';

// Condition categories with colors matching web app
const CONDITION_CATEGORIES = [
  { id: 'very-good', label: 'Very Good', range: '≥ 90', color: '#15803d' },
  { id: 'good', label: 'Good', range: '70-89', color: '#22c55e' },
  { id: 'fair', label: 'Fair', range: '50-69', color: '#eab308' },
  { id: 'poor', label: 'Poor', range: '35-49', color: '#f97316' },
  { id: 'very-poor', label: 'Very Poor', range: '1-34', color: '#ef4444' },
  { id: 'invalid', label: 'Invalid', range: '< 1', color: '#c8c8c8' },
];

export interface HighwayStats {
  totalSegments: number;
  totalMiles: number;
  bins: Array<{
    category: string;
    count: number;
    miles: number;
    percentage: number;
  }>;
}

interface PMISLegendProps {
  visible: boolean;
  highway?: string;
  county?: string;
  stats?: HighwayStats;
  selectedCategory: string | null;
  onCategorySelect: (category: string | null) => void;
  onClose?: () => void;
}

export default function PMISLegend({
  visible,
  highway,
  county,
  stats,
  selectedCategory,
  onCategorySelect,
  onClose,
}: PMISLegendProps) {
  const [expanded, setExpanded] = useState(true);

  if (!visible) return null;

  const hasStats = stats && stats.bins.length > 0;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTitle}>
          <Text style={styles.title}>
            {highway ? `${highway} Condition` : 'Condition Score'}
          </Text>
          {county && (
            <Text style={styles.subtitle}>{county} County</Text>
          )}
        </View>
        <View style={styles.headerButtons}>
          <TouchableOpacity
            onPress={() => setExpanded(!expanded)}
            style={styles.iconButton}
          >
            <Text style={styles.iconText}>{expanded ? '−' : '+'}</Text>
          </TouchableOpacity>
          {onClose && (
            <TouchableOpacity onPress={onClose} style={styles.iconButton}>
              <Text style={styles.iconText}>×</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Legend Items */}
      {expanded && (
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {CONDITION_CATEGORIES.map((category) => {
            const statData = stats?.bins.find(b => b.category === category.id);
            const isSelected = selectedCategory === category.id;

            return (
              <TouchableOpacity
                key={category.id}
                style={[
                  styles.legendItem,
                  isSelected && styles.legendItemSelected,
                ]}
                onPress={() => {
                  if (selectedCategory === category.id) {
                    onCategorySelect(null); // Deselect
                  } else {
                    onCategorySelect(category.id);
                  }
                }}
                activeOpacity={0.7}
              >
                <View style={styles.legendItemLeft}>
                  <View
                    style={[styles.colorBar, { backgroundColor: category.color }]}
                  />
                  <View>
                    <Text
                      style={[
                        styles.categoryLabel,
                        isSelected && styles.categoryLabelSelected,
                      ]}
                    >
                      {category.label}
                    </Text>
                    <Text style={styles.rangeLabel}>({category.range})</Text>
                  </View>
                </View>

                {hasStats && statData && (
                  <View style={styles.statsContainer}>
                    <Text style={styles.percentage}>
                      {statData.percentage.toFixed(1)}%
                    </Text>
                    <Text style={styles.miles}>
                      {statData.miles.toFixed(1)} mi
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}

          {/* Progress bars when stats available */}
          {hasStats && (
            <View style={styles.progressContainer}>
              {CONDITION_CATEGORIES.map((category) => {
                const statData = stats?.bins.find(b => b.category === category.id);
                const percentage = statData?.percentage || 0;

                return (
                  <View key={`bar-${category.id}`} style={styles.progressBarWrapper}>
                    <View
                      style={[
                        styles.progressBar,
                        {
                          width: `${Math.max(1, percentage)}%`,
                          backgroundColor: category.color,
                        },
                      ]}
                    />
                  </View>
                );
              })}
            </View>
          )}

          {/* Totals */}
          {hasStats && (
            <View style={styles.totals}>
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Total Segments</Text>
                <Text style={styles.totalValue}>
                  {selectedCategory
                    ? stats?.bins.find(b => b.category === selectedCategory)?.count || 0
                    : stats?.totalSegments || 0}
                </Text>
              </View>
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Total Miles</Text>
                <Text style={styles.totalValue}>
                  {selectedCategory
                    ? (stats?.bins.find(b => b.category === selectedCategory)?.miles || 0).toFixed(1)
                    : (stats?.totalMiles || 0).toFixed(1)}
                </Text>
              </View>
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    right: 10,
    top: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
    maxWidth: 220,
    minWidth: 180,
    maxHeight: '70%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  headerTitle: {
    flex: 1,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
  },
  subtitle: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 2,
  },
  headerButtons: {
    flexDirection: 'row',
    gap: 4,
  },
  iconButton: {
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 4,
  },
  iconText: {
    fontSize: 18,
    color: '#6b7280',
    fontWeight: '300',
  },
  content: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  legendItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 8,
    marginVertical: 2,
    borderRadius: 8,
  },
  legendItemSelected: {
    backgroundColor: '#eff6ff',
  },
  legendItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  colorBar: {
    width: 20,
    height: 6,
    borderRadius: 3,
  },
  categoryLabel: {
    fontSize: 13,
    color: '#374151',
    fontWeight: '500',
  },
  categoryLabelSelected: {
    color: '#2563eb',
    fontWeight: '600',
  },
  rangeLabel: {
    fontSize: 10,
    color: '#9ca3af',
  },
  statsContainer: {
    alignItems: 'flex-end',
  },
  percentage: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
  },
  miles: {
    fontSize: 10,
    color: '#6b7280',
  },
  progressContainer: {
    marginTop: 12,
    gap: 4,
  },
  progressBarWrapper: {
    height: 4,
    backgroundColor: '#f3f4f6',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    borderRadius: 2,
  },
  totals: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  totalLabel: {
    fontSize: 12,
    color: '#6b7280',
  },
  totalValue: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1f2937',
  },
});
