import type { PropsWithChildren } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { theme } from '@/theme/tokens';

type CardProps = PropsWithChildren<{
  style?: ViewStyle;
  padded?: boolean;
}>;

/** Mirrors web `.card` — crisp white surface, subtle stone border, rounded-2xl, low elevation. */
export function Card({ children, style, padded = true }: CardProps) {
  return (
    <View style={[styles.card, padded && styles.padded, style]}>{children}</View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    borderRadius: theme.radii.lg,
    overflow: 'hidden',
    ...theme.shadows.xs,
  },
  padded: {
    padding: theme.spacing['2xl'],
  },
});
