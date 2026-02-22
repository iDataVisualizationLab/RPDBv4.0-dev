import { View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useMap } from '@/context/MapContext';
import { ThemedView, ThemedText, ThemedSearchBar } from '@/components/themed';

export default function Level1SearchScreen() {
  const { theme } = useMap();
  
  return (
    <ThemedView variant="surface" style={styles.container}>
      <View style={styles.searchWrapper}>
        <ThemedSearchBar placeholder="Search by highway, district..." onChangeText={() => {}} />
      </View>
      <View style={styles.content}>
        <Ionicons name="search-outline" size={64} color={theme.textTertiary} />
        <ThemedText variant="primary" style={styles.emptyText}>Search for Level 1 sections</ThemedText>
        <ThemedText variant="secondary" style={styles.emptySubtext}>Enter a highway name or district to find sections</ThemedText>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  searchWrapper: { margin: 16 },
  content: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  emptyText: { marginTop: 16, fontSize: 18, fontWeight: '600' },
  emptySubtext: { marginTop: 8, fontSize: 14, textAlign: 'center' },
});
