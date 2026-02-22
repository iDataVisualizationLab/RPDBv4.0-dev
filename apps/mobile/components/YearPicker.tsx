import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  FlatList,
  useWindowDimensions,
} from 'react-native';

interface YearPickerProps {
  selectedYear: number;
  years: number[];
  onYearChange: (year: number) => void;
  disabled?: boolean;
}

export default function YearPicker({
  selectedYear,
  years,
  onYearChange,
  disabled = false,
}: YearPickerProps) {
  const { width } = useWindowDimensions();
  const [modalVisible, setModalVisible] = useState(false);

  const handleYearSelect = (year: number) => {
    onYearChange(year);
    setModalVisible(false);
  };

  // Calculate styles based on screen width
  const dynamicStyles = {
    modalContent: {
      width: width - 40,
    },
    yearItem: {
      minWidth: (width - 80) / 4 - 8,
    },
  };

  return (
    <View>
      {/* Year Button */}
      <TouchableOpacity
        style={[styles.button, disabled && styles.buttonDisabled]}
        onPress={() => setModalVisible(true)}
        disabled={disabled}
      >
        <Text style={styles.label}>Year</Text>
        <View style={styles.yearBadge}>
          <Text style={styles.yearText}>{selectedYear}</Text>
          <Text style={styles.chevron}>▼</Text>
        </View>
      </TouchableOpacity>

      {/* Year Selection Modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setModalVisible(false)}
        >
          <View style={[styles.modalContent, dynamicStyles.modalContent]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Year</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Text style={styles.closeButton}>×</Text>
              </TouchableOpacity>
            </View>

            <FlatList
              data={years}
              keyExtractor={(item) => item.toString()}
              numColumns={4}
              contentContainerStyle={styles.yearGrid}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.yearItem,
                    dynamicStyles.yearItem,
                    item === selectedYear && styles.yearItemSelected,
                  ]}
                  onPress={() => handleYearSelect(item)}
                >
                  <Text
                    style={[
                      styles.yearItemText,
                      item === selectedYear && styles.yearItemTextSelected,
                    ]}
                  >
                    {item}
                  </Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    position: 'absolute',
    bottom: 20,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    gap: 8,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  label: {
    fontSize: 13,
    color: '#6b7280',
  },
  yearBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2563eb',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 6,
  },
  yearText: {
    color: 'white',
    fontWeight: '600',
    fontSize: 14,
  },
  chevron: {
    color: 'white',
    fontSize: 10,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: 'white',
    borderRadius: 16,
    maxHeight: '70%',
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
  },
  closeButton: {
    fontSize: 28,
    color: '#6b7280',
    lineHeight: 28,
  },
  yearGrid: {
    padding: 12,
  },
  yearItem: {
    flex: 1,
    margin: 4,
    paddingVertical: 12,
    backgroundColor: '#f3f4f6',
    borderRadius: 8,
    alignItems: 'center',
  },
  yearItemSelected: {
    backgroundColor: '#2563eb',
  },
  yearItemText: {
    fontSize: 14,
    color: '#374151',
    fontWeight: '500',
  },
  yearItemTextSelected: {
    color: 'white',
    fontWeight: '600',
  },
});
