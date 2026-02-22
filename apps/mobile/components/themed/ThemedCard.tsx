import React from 'react';
import { View, ViewProps, StyleSheet } from 'react-native';
import { useMap } from '@/context/MapContext';

interface ThemedCardProps extends ViewProps {
  bordered?: boolean;
}

export function ThemedCard({ bordered = true, style, ...props }: ThemedCardProps) {
  const { theme } = useMap();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.background,
          borderColor: bordered ? theme.border : 'transparent',
        },
        style,
      ]}
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
  },
});
