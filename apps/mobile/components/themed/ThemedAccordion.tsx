import React, { useState } from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useMap } from '@/context/MapContext';
import { ThemedView } from './ThemedView';
import { ThemedText } from './ThemedText';

interface ThemedAccordionProps {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}

export function ThemedAccordion({ title, children, defaultOpen = false }: ThemedAccordionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const { theme } = useMap();

  return (
    <ThemedView variant="background" style={styles.container}>
      <TouchableOpacity
        style={[styles.header, { borderBottomColor: theme.border }]}
        onPress={() => setIsOpen(!isOpen)}
      >
        <ThemedText variant="primary" style={styles.title}>{title}</ThemedText>
        <Ionicons
          name={isOpen ? 'chevron-up' : 'chevron-down'}
          size={20}
          color={theme.textSecondary}
        />
      </TouchableOpacity>
      {isOpen && <View style={styles.content}>{children}</View>}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    marginBottom: 12,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
  },
  content: {
    padding: 16,
  },
});
