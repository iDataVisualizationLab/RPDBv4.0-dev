import { View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useMap } from '@/context/MapContext';
import { ThemedView, ThemedText, ThemedSearchBar } from '@/components/themed';

export default function ExperimentalSearchScreen() {
  const { theme } = useMap();
  
  return (
    <ThemedView variant="surface" style={styles.container}>
      <View style={styles.searchWrapper}>
        <ThemedSearchBar placeholder="Search experimental sections..." onChangeText={() => {}} />
      </View>
      <View style={styles.content}>
        <Ionicons name="flask-outline" size={64} color={theme.textTertiary} />
        <ThemedText variant="primary" style={styles.emptyText}>Search Experimental Sections</ThemedText>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  searchWrapper: { margin: 16 },
  content: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { fontSize: 18, fontWeight: '600', marginTop: 16 },
});
