import { useState, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Linking, TextInput, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { API_BASE } from '@/services/sectionsApi';
import { useMap } from '@/context/MapContext';

interface Specification {
  'No.': number;
  Name: string;
  Link: string;
}

interface SpecificationSection {
  id: string;
  title: string;
  apiPath: string;
  color: string;
  bgColor: string;
}

const SECTIONS: SpecificationSection[] = [
  {
    id: 'standard',
    title: 'Standard Specifications',
    apiPath: 'specifications/standard_specifications/specification_list.json',
    color: '#2563eb',
    bgColor: '#dbeafe',
  },
  {
    id: 'manuals',
    title: 'Manuals & Guidelines',
    apiPath: 'specifications/manual_and_guidelines/specification_list.json',
    color: '#2563eb',
    bgColor: '#dbeafe',
  },
  {
    id: 'roadway',
    title: 'Roadway Standards',
    apiPath: 'specifications/roadway_standards/specification_list.json',
    color: '#2563eb',
    bgColor: '#dbeafe',
  },
];

export default function SpecificationsScreen() {
  const { theme } = useMap();
  const [activeSection, setActiveSection] = useState<string>('standard');
  const [specifications, setSpecifications] = useState<Specification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const currentSection = SECTIONS.find(s => s.id === activeSection)!;

  useEffect(() => {
    const fetchSpecifications = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(
          `${API_BASE}/get-proxy?path=${encodeURIComponent(currentSection.apiPath)}`
        );
        if (!response.ok) throw new Error('Failed to fetch specifications');
        const data = await response.json();
        setSpecifications(data.data || data || []);
      } catch (err) {
        console.error('Error fetching specifications:', err);
        setError('Failed to load specifications. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    fetchSpecifications();
  }, [activeSection, currentSection.apiPath]);

  const filteredSpecs = useMemo(() => {
    if (!searchQuery.trim()) return specifications;
    return specifications.filter(spec =>
      spec.Name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [specifications, searchQuery]);

  const openLink = (url: string) => {
    Linking.openURL(url).catch(err => console.error('Failed to open URL:', err));
  };

  const renderSectionTab = (section: SpecificationSection) => (
    <TouchableOpacity
      key={section.id}
      style={[
        styles.tab,
        activeSection === section.id && { backgroundColor: section.color },
      ]}
      onPress={() => {
        setActiveSection(section.id);
        setSearchQuery('');
      }}
    >
      <Text
        style={[
          styles.tabText,
          activeSection === section.id && styles.tabTextActive,
        ]}
      >
        {section.title}
      </Text>
    </TouchableOpacity>
  );

  const renderItem = ({ item, index }: { item: Specification; index: number }) => (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: theme.background }]}
      onPress={() => openLink(item.Link)}
    >
      <View style={styles.cardIcon}>
        <Ionicons name="document-text" size={28} color="#2563eb" />
      </View>
      <View style={styles.cardContent}>
        <Text style={[styles.cardTitle, { color: theme.text }]} numberOfLines={3}>{item.Name}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={theme.textTertiary} />
    </TouchableOpacity>
  );

  const renderHeader = () => (
    <View style={styles.header}>
      <Text style={styles.headerTitle}>TxDOT Specifications</Text>
      <Text style={styles.headerSubtitle}>Standard specifications, manuals, and guidelines</Text>
      
      {/* Section Tabs */}
      <View style={styles.tabsContainer}>
        {SECTIONS.map(renderSectionTab)}
      </View>

      {/* Search Box */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={18} color="#9ca3af" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder={`Search ${currentSection.title.toLowerCase()}...`}
          placeholderTextColor="#9ca3af"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={18} color="#9ca3af" />
          </TouchableOpacity>
        )}
      </View>

      {/* Info Tip */}
      <View style={styles.tipBox}>
        <Ionicons name="information-circle-outline" size={18} color="#6b7280" />
        <Text style={styles.tipText}>
          Tap to open external link
        </Text>
      </View>

      {/* Results Count */}
      {!loading && (
        <Text style={styles.resultsCount}>
          {filteredSpecs.length} {filteredSpecs.length === 1 ? 'item' : 'items'} found
        </Text>
      )}
    </View>
  );

  const renderEmpty = () => {
    if (loading) {
      return (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={currentSection.color} />
          <Text style={styles.loadingText}>Loading specifications...</Text>
        </View>
      );
    }

    if (error) {
      return (
        <View style={styles.centered}>
          <Ionicons name="alert-circle-outline" size={48} color="#ef4444" />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity
            style={[styles.retryButton, { backgroundColor: currentSection.color }]}
            onPress={() => setActiveSection(activeSection)}
          >
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <View style={styles.centered}>
        <Ionicons name="document-text-outline" size={48} color="#9ca3af" />
        <Text style={styles.emptyText}>No specifications found</Text>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.surface }]}>
      <FlatList
        data={filteredSpecs}
        renderItem={renderItem}
        keyExtractor={(item, index) => `${item['No.'] || index}`}
        contentContainerStyle={styles.list}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmpty}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f3f4f6' },
  list: { padding: 16, paddingBottom: 32 },
  header: { marginBottom: 16 },
  headerTitle: { fontSize: 22, fontWeight: 'bold', color: '#1f2937' },
  headerSubtitle: { fontSize: 14, color: '#6b7280', marginTop: 4 },
  
  // Tabs
  tabsContainer: {
    flexDirection: 'row',
    marginTop: 16,
    gap: 8,
    flexWrap: 'wrap',
  },
  tab: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#e5e7eb',
  },
  tabText: { fontSize: 13, fontWeight: '500', color: '#4b5563' },
  tabTextActive: { color: '#fff' },
  
  // Search
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 10,
    paddingHorizontal: 12,
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  searchIcon: { marginRight: 8 },
  searchInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 15,
    color: '#1f2937',
  },
  
  // Tip Box
  tipBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#f3f4f6',
  },
  tipText: { fontSize: 13, flex: 1, color: '#6b7280' },
  
  resultsCount: {
    fontSize: 13,
    color: '#6b7280',
    marginTop: 12,
  },
  
  // Cards
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  cardIcon: { marginRight: 12 },
  cardContent: { flex: 1 },
  cardTitle: { fontSize: 14, fontWeight: '600', color: '#1f2937', lineHeight: 20 },
  
  // States
  centered: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  loadingText: { fontSize: 14, color: '#6b7280', marginTop: 12 },
  errorText: { fontSize: 14, color: '#ef4444', marginTop: 12, textAlign: 'center' },
  retryButton: {
    marginTop: 16,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryText: { color: '#fff', fontWeight: '600' },
  emptyText: { fontSize: 14, color: '#9ca3af', marginTop: 12 },
});
