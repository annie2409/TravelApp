import { Image, Text, View, type ViewStyle } from 'react-native';

import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

type BrandMarkProps = {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  style?: ViewStyle;
};

const iconSizes = { sm: 28, md: 32, lg: 40 } as const;

export function BrandMark({
  size = 'md',
  showWordmark = true,
  style,
}: BrandMarkProps) {
  const { typography } = useTheme();
  const styles = useThemedStyles(createStyles);
  const iconSize = iconSizes[size];
  const wordmarkStyle =
    size === 'sm'
      ? typography.button
      : size === 'lg'
        ? typography.title
        : typography.brand;

  return (
    <View style={[styles.row, style]} accessibilityRole="header">
      <Image
        source={require('../../../assets/airplane.png')}
        style={{ width: iconSize, height: iconSize }}
        accessible={!showWordmark}
        accessibilityLabel={showWordmark ? undefined : 'WanderSync'}
      />
      {showWordmark ? (
        <Text style={[wordmarkStyle, styles.wordmark]}>WanderSync</Text>
      ) : null}
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
  },
  wordmark: {
    color: theme.colors.accentText,
  },
});
