import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function TrafficDataScreen() {
  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Ionicons name="car" size={48} color="#2563eb" />
        <Text style={styles.title}>Traffic Data</Text>
        <Text style={styles.subtitle}>Annual Average Daily Traffic (AADT)</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>About Traffic Data</Text>
        <Text style={styles.cardText}>
          AADT represents the total volume of vehicle traffic on a highway segment 
          for a year, divided by 365 days. This data helps in planning maintenance 
          and understanding pavement wear patterns.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Key Metrics</Text>
        <View style={styles.metricItem}>
          <Ionicons name="speedometer" size={24} color="#2563eb" />
          <View style={styles.metricText}>
            <Text style={styles.metricTitle}>AADT</Text>
            <Text style={styles.metricDesc}>Average vehicles per day</Text>
          </View>
        </View>
        <View style={styles.metricItem}>
          <Ionicons name="bus" size={24} color="#2563eb" />
          <View style={styles.metricText}>
            <Text style={styles.metricTitle}>Truck Percentage</Text>
            <Text style={styles.metricDesc}>Commercial vehicle ratio</Text>
          </View>
        </View>
        <View style={styles.metricItem}>
          <Ionicons name="trending-up" size={24} color="#2563eb" />
          <View style={styles.metricText}>
            <Text style={styles.metricTitle}>18-KIP ESALs</Text>
            <Text style={styles.metricDesc}>Equivalent single axle loads</Text>
          </View>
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
  metricItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  metricText: {
    marginLeft: 16,
  },
  metricTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1f2937',
  },
  metricDesc: {
    fontSize: 13,
    color: '#6b7280',
    marginTop: 2,
  },
});
