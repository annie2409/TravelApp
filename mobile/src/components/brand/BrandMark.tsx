import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { theme } from '@/theme/tokens';

type BrandMarkProps = {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  style?: ViewStyle;
};

const iconSizes = { sm: 24, md: 32, lg: 40 } as const;

/** Globe mark + WanderSync wordmark — matches web login / dashboard nav. */
export function BrandMark({
  size = 'md',
  showWordmark = true,
  style,
}: BrandMarkProps) {
  const iconSize = iconSizes[size];
  const wordmarkStyle =
    size === 'sm'
      ? theme.typography.button
      : size === 'lg'
        ? theme.typography.title
        : theme.typography.brand;

  return (
    <View style={[styles.row, style]} accessibilityRole="header">
      <Svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 32 32"
        accessibilityLabel="WanderSync"
      >
        <Circle
          cx="16"
          cy="16"
          r="14"
          stroke={theme.colors.accentPrimary}
          strokeWidth="1.5"
          fill="none"
        />
        <Path
          d="M8 16 C8 10 16 6 16 6 C16 6 24 10 24 16 C24 22 16 26 16 26 C16 26 8 22 8 16Z"
          stroke={theme.colors.accentPrimary}
          strokeWidth="1.5"
          fill="none"
        />
        <Path
          d="M16 6 L16 26M8 16 L24 16"
          stroke={theme.colors.accentPrimary}
          strokeWidth="1"
          strokeDasharray="2 2"
        />
      </Svg>
      {showWordmark ? (
        <Text style={[wordmarkStyle, styles.wordmark]}>WanderSync</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  wordmark: {
    color: theme.colors.accentText,
  },
});
