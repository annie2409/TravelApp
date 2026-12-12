import type { PropsWithChildren } from 'react';
import { View, type ViewStyle } from 'react-native';

import { useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

type CardProps = PropsWithChildren<{
  style?: ViewStyle;
  padded?: boolean;
}>;

/** Mirrors web `.card` — elevated surface, subtle border, rounded-2xl, low elevation. */
export function Card({ children, style, padded = true }: CardProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={[styles.card, padded && styles.padded, style]}>{children}</View>
  );
}

const createStyles = (theme: AppTheme) => ({
  card: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    borderRadius: theme.radii.lg,
    overflow: 'hidden' as const,
    ...theme.shadows.xs,
  },
  padded: {
    padding: theme.spacing['2xl'],
  },
});
