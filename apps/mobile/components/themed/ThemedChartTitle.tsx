import React from 'react';
import { View, StyleSheet } from 'react-native';
import { ThemedText } from './ThemedText';

interface ThemedChartTitleProps {
  title: string;
  subtitle?: string;
}

export function ThemedChartTitle({ title, subtitle }: ThemedChartTitleProps) {
  return (
    <View style={styles.container}>
      <ThemedText variant="primary" style={styles.title}>{title}</ThemedText>
      {subtitle && <ThemedText variant="secondary" style={styles.subtitle}>{subtitle}</ThemedText>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
  },
  subtitle: {
    fontSize: 13,
    marginTop: 4,
  },
});
