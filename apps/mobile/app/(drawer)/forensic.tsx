import { useState, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Linking, ActivityIndicator, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { API_BASE, PROXY_URL, ForensicEvaluation } from '@/services/sectionsApi';

const FORENSIC_PREFIX = 'forensic_evaluations/';

function buildEvaluationsFromBlobs(blobs: { name: string; last_modified: string | null }[]): ForensicEvaluation[] {
  const seen = new Set<string>();
  const result: ForensicEvaluation[] = [];
  for (const blob of blobs) {
    if (!blob.name.toLowerCase().endsWith('.pdf')) continue;
    const parts = blob.name.split('/');
    const folder = parts.length >= 2 ? parts[parts.length - 2] : parts[0];
    if (seen.has(folder)) continue;
    seen.add(folder);
    const date = blob.last_modified
      ? new Date(blob.last_modified).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
      : '';
    result.push({
      id: String(result.length + 1),
      title: folder.replace(/_/g, ' '),
      date,
      pdfUrl: `${PROXY_URL}${encodeURIComponent(blob.name)}`,
    });
  }
  return result;
}

export default function ForensicScreen() {
  const [evaluations, setEvaluations] = useState<ForensicEvaluation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetch(`${API_BASE}/list-blobs?prefix=${encodeURIComponent(FORENSIC_PREFIX)}`)
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then((json) => {
        const blobs = json?.data ?? [];
        setEvaluations(buildEvaluationsFromBlobs(blobs));
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return evaluations;
    return evaluations.filter((e) => e.title.toLowerCase().includes(q));
  }, [evaluations, search]);

  const openPDF = (evaluation: ForensicEvaluation) => {
    Linking.openURL(evaluation.pdfUrl).catch(err => {
      console.error('Failed to open PDF:', err);
    });
  };

  const renderItem = ({ item, index }: { item: ForensicEvaluation; index: number }) => (
    <View style={styles.row}>
      <Text style={styles.rowNum}>{index + 1}</Text>
      <View style={styles.rowContent}>
        <Text style={styles.rowTitle} numberOfLines={2}>{item.title}</Text>
        {item.date ? <Text style={styles.rowDate}>{item.date}</Text> : null}
      </View>
      <TouchableOpacity style={styles.pdfBtn} onPress={() => openPDF(item)} activeOpacity={0.7}>
        <Ionicons name="document-text" size={20} color="#fff" />
        <Text style={styles.pdfBtnText}>PDF</Text>
      </TouchableOpacity>
    </View>
  );

  const placeholder = (
    <View style={styles.searchRow}>
      <Ionicons name="search" size={16} color="#9ca3af" style={styles.searchIcon} />
      <TextInput
        style={styles.searchInput}
        placeholder="Search evaluations..."
        placeholderTextColor="#9ca3af"
        value={search}
        onChangeText={setSearch}
        autoCorrect={false}
      />
      {search.length > 0 && (
        <TouchableOpacity onPress={() => setSearch('')}>
          <Ionicons name="close-circle" size={18} color="#9ca3af" />
        </TouchableOpacity>
      )}
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#2563eb" />
        <Text style={{ marginTop: 12, color: '#6b7280' }}>Loading evaluations...</Text>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: 'center', alignItems: 'center', padding: 32 }]}>
        <Ionicons name="alert-circle-outline" size={48} color="#ef4444" />
        <Text style={{ marginTop: 12, color: '#ef4444', textAlign: 'center' }}>Failed to load: {error}</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Forensic Evaluations</Text>
        <Text style={styles.headerSubtitle}>{evaluations.length} evaluation{evaluations.length !== 1 ? 's' : ''}</Text>
      </View>

      {/* Table */}
      <FlatList
        data={filtered}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <View>
            {placeholder}
            {/* Column headers */}
            <View style={styles.tableHeader}>
              <Text style={[styles.thCell, { width: 36 }]}>No.</Text>
              <Text style={[styles.thCell, { flex: 1 }]}>Section / Title</Text>
              <Text style={[styles.thCell, { width: 64, textAlign: 'center' }]}>Report</Text>
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="folder-open-outline" size={48} color="#9ca3af" />
            <Text style={styles.emptyText}>{search ? 'No results found' : 'No evaluations available'}</Text>
          </View>
        }
        contentContainerStyle={styles.list}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f3f4f6' },
  header: {
    backgroundColor: '#1e3a5f',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#fff' },
  headerSubtitle: { fontSize: 13, color: '#93c5fd', marginTop: 2 },
  list: { padding: 12 },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    gap: 8,
  },
  searchIcon: {},
  searchInput: { flex: 1, fontSize: 14, color: '#1f2937', paddingVertical: 0 },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#1e3a5f',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginBottom: 4,
  },
  thCell: { fontSize: 12, fontWeight: '600', color: '#fff', textTransform: 'uppercase', letterSpacing: 0.5 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginBottom: 6,
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#2563eb',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    gap: 10,
  },
  rowNum: { width: 24, fontSize: 13, fontWeight: '700', color: '#6b7280', textAlign: 'center' },
  rowContent: { flex: 1 },
  rowTitle: { fontSize: 14, fontWeight: '600', color: '#1f2937', lineHeight: 20 },
  rowDate: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  pdfBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2563eb',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 4,
  },
  pdfBtnText: { fontSize: 12, fontWeight: '700', color: '#fff' },
  empty: { alignItems: 'center', paddingVertical: 40 },
  emptyText: { marginTop: 12, fontSize: 16, color: '#9ca3af' },
});

