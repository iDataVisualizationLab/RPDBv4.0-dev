import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useMap } from '@/context/MapContext';

export default function HighwayHeatmapScreen() {
  const { theme } = useMap();
  
  return (
    <View style={[styles.container, { backgroundColor: theme.surface }]}>
      <View style={styles.content}>
        <Ionicons name="map" size={64} color="#2563eb" />
        <Text style={[styles.title, { color: theme.text }]}>Highway Heatmap</Text>
        <Text style={styles.subtitle}>Coming Soon</Text>
        <Text style={[styles.description, { color: theme.textSecondary }]}>
          Interactive heatmap visualization of highway conditions across Texas districts.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f3f4f6',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
    marginTop: 16,
  },
  subtitle: {
    fontSize: 16,
    color: '#2563eb',
    fontWeight: '600',
    marginTop: 8,
  },
  description: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    marginTop: 12,
    lineHeight: 22,
  },
});
