import React from 'react';
import { View, ViewProps, StyleSheet } from 'react-native';
import { useMap } from '@/context/MapContext';

type ThemedViewVariant = 'background' | 'surface' | 'surfaceVariant' | 'transparent';

interface ThemedViewProps extends ViewProps {
  variant?: ThemedViewVariant;
}

export function ThemedView({ variant = 'background', style, ...props }: ThemedViewProps) {
  const { theme } = useMap();

  const backgroundColor = {
    background: theme.background,
    surface: theme.surface,
    surfaceVariant: theme.surfaceVariant,
    transparent: 'transparent',
  }[variant];

  return <View style={[{ backgroundColor }, style]} {...props} />;
}
