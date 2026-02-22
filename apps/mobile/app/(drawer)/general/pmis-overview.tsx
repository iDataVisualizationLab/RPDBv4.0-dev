import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useMap } from '@/context/MapContext';

export default function PMISOverviewScreen() {
  const { theme } = useMap();
  
  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.surface }]}>
      <View style={[styles.header, { backgroundColor: theme.background, borderBottomColor: theme.border }]}>
        <Ionicons name="analytics" size={48} color="#2563eb" />
        <Text style={[styles.title, { color: theme.text }]}>PMIS Overview</Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>Pavement Management Information System</Text>
        <View style={[styles.comingSoonBadge, { backgroundColor: theme.surface }]}>
          <Ionicons name="time-outline" size={14} color={theme.textSecondary} />
          <Text style={[styles.comingSoonText, { color: theme.textSecondary }]}>Coming Soon</Text>
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: theme.background }]}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>What is PMIS?</Text>
        <Text style={[styles.cardText, { color: theme.textSecondary }]}>
          The Pavement Management Information System (PMIS) is TxDOT's comprehensive 
          database for tracking pavement conditions across Texas highways.
        </Text>
      </View>

      <View style={styles.statsContainer}>
        <View style={[styles.statCard, { backgroundColor: theme.background }]}>
          <Text style={styles.statNumber}>80,000+</Text>
          <Text style={[styles.statLabel, { color: theme.textSecondary }]}>Miles Tracked</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: theme.background }]}>
          <Text style={styles.statNumber}>254</Text>
          <Text style={[styles.statLabel, { color: theme.textSecondary }]}>Counties</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: theme.background }]}>
          <Text style={styles.statNumber}>25</Text>
          <Text style={[styles.statLabel, { color: theme.textSecondary }]}>Districts</Text>
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: theme.background }]}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>Condition Scores</Text>
        <View style={styles.scoreItem}>
          <View style={[styles.scoreDot, { backgroundColor: '#15803d' }]} />
          <Text style={[styles.scoreText, { color: theme.text }]}>Very Good (≥90)</Text>
        </View>
        <View style={styles.scoreItem}>
          <View style={[styles.scoreDot, { backgroundColor: '#22c55e' }]} />
          <Text style={[styles.scoreText, { color: theme.text }]}>Good (70-89)</Text>
        </View>
        <View style={styles.scoreItem}>
          <View style={[styles.scoreDot, { backgroundColor: '#eab308' }]} />
          <Text style={[styles.scoreText, { color: theme.text }]}>Fair (50-69)</Text>
        </View>
        <View style={styles.scoreItem}>
          <View style={[styles.scoreDot, { backgroundColor: '#f97316' }]} />
          <Text style={[styles.scoreText, { color: theme.text }]}>Poor (35-49)</Text>
        </View>
        <View style={styles.scoreItem}>
          <View style={[styles.scoreDot, { backgroundColor: '#ef4444' }]} />
          <Text style={[styles.scoreText, { color: theme.text }]}>Very Poor (1-34)</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f3f4f6',
  },
  header: {
    alignItems: 'center',
    paddingVertical: 30,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
    marginTop: 12,
  },
  subtitle: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 4,
  },
  comingSoonBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 12,
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  comingSoonText: {
    fontSize: 12,
    color: '#6b7280',
    fontWeight: '500',
  },
  card: {
    backgroundColor: '#fff',
    margin: 16,
    padding: 20,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 12,
  },
  cardText: {
    fontSize: 14,
    color: '#6b7280',
    lineHeight: 22,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginHorizontal: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  statNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2563eb',
  },
  statLabel: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 4,
  },
  scoreItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  scoreDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    marginRight: 12,
  },
  scoreText: {
    fontSize: 14,
    color: '#374151',
  },
});
