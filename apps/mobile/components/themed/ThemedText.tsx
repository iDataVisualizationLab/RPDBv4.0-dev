import React from 'react';
import { Text, TextProps } from 'react-native';
import { useMap } from '@/context/MapContext';

type ThemedTextVariant = 'primary' | 'secondary' | 'tertiary' | 'error';

interface ThemedTextProps extends TextProps {
  variant?: ThemedTextVariant;
}

export function ThemedText({ variant = 'primary', style, ...props }: ThemedTextProps) {
  const { theme } = useMap();

  const color = {
    primary: theme.text,
    secondary: theme.textSecondary,
    tertiary: theme.textTertiary,
    error: theme.error,
  }[variant];

  return <Text style={[{ color }, style]} {...props} />;
}
