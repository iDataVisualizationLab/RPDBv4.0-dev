import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

const sectionCategories = [
  { id: 'level_one', title: 'Level One Sections', icon: 'layers-outline' as const },
  { id: 'special', title: 'Special Sections', icon: 'star-outline' as const },
  { id: 'experimental', title: 'Experimental Sections', icon: 'flask-outline' as const },
  { id: 'forensic', title: 'Forensic Evaluations', icon: 'search-outline' as const },
];

export default function SectionsScreen() {
  const router = useRouter();

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Section Categories</Text>
        <Text style={styles.subtitle}>Browse pavement sections by category</Text>
      </View>

      <View style={styles.grid}>
        {sectionCategories.map((category) => (
          <TouchableOpacity
            key={category.id}
            style={styles.card}
            onPress={() => {
              // Navigate to section detail - can be implemented later
              console.log(`Navigate to ${category.id}`);
            }}
          >
            <Ionicons name={category.icon} size={32} color="#2563eb" />
            <Text style={styles.cardTitle}>{category.title}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  header: {
    padding: 20,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#111827',
  },
  subtitle: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 4,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 12,
  },
  card: {
    width: '47%',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    margin: '1.5%',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginTop: 12,
    textAlign: 'center',
  },
});
