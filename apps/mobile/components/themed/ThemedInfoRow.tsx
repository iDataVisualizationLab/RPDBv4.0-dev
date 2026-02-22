import React from 'react';
import { View, StyleSheet } from 'react-native';
import { ThemedText } from './ThemedText';

interface ThemedInfoRowProps {
  label: string;
  value: string | number;
}

export function ThemedInfoRow({ label, value }: ThemedInfoRowProps) {
  return (
    <View style={styles.row}>
      <ThemedText variant="secondary" style={styles.label}>{label}</ThemedText>
      <ThemedText variant="primary" style={styles.value}>{value}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  label: {
    fontSize: 14,
  },
  value: {
    fontSize: 14,
    fontWeight: '500',
  },
});
