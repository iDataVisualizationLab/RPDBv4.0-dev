import { View, Text, StyleSheet, FlatList, TouchableOpacity, Linking, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FORENSIC_EVALUATIONS, ForensicEvaluation } from '@/services/sectionsApi';

export default function ForensicScreen() {
  const openPDF = (evaluation: ForensicEvaluation) => {
    Linking.openURL(evaluation.pdfUrl).catch(err => {
      console.error('Failed to open PDF:', err);
    });
  };

  const renderItem = ({ item }: { item: ForensicEvaluation }) => (
    <TouchableOpacity style={styles.card} onPress={() => openPDF(item)}>
      <View style={styles.cardIcon}>
        <Ionicons name="document-text" size={28} color="#2563eb" />
      </View>
      <View style={styles.cardContent}>
        <Text style={styles.cardTitle}>{item.title}</Text>
        <View style={styles.meta}>
          <Ionicons name="calendar-outline" size={14} color="#6b7280" />
          <Text style={styles.metaText}>{item.date}</Text>
        </View>
      </View>
      <Ionicons name="chevron-forward" size={20} color="#9ca3af" />
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={FORENSIC_EVALUATIONS}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Forensic Evaluations</Text>
            <Text style={styles.headerSubtitle}>Pavement failure investigations and analyses</Text>
            <View style={styles.tipBox}>
              <Ionicons name="information-circle-outline" size={18} color="#2563eb" />
              <Text style={styles.tipText}>Tap any evaluation to view the PDF report</Text>
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="folder-open-outline" size={48} color="#9ca3af" />
            <Text style={styles.emptyText}>No evaluations available</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f3f4f6' },
  list: { padding: 16 },
  header: { marginBottom: 16 },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: '#1f2937' },
  headerSubtitle: { fontSize: 14, color: '#6b7280', marginTop: 4 },
  tipBox: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    gap: 8, 
    marginTop: 12, 
    backgroundColor: '#f3f4f6', 
    padding: 12, 
    borderRadius: 8,
  },
  tipText: { fontSize: 13, color: '#6b7280', flex: 1 },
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
  cardTitle: { fontSize: 15, fontWeight: '600', color: '#1f2937', lineHeight: 20 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8 },
  metaText: { fontSize: 12, color: '#6b7280' },
  empty: { alignItems: 'center', paddingVertical: 40 },
  emptyText: { marginTop: 12, fontSize: 16, color: '#9ca3af' },
});
