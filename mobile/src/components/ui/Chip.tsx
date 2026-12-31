import { Pressable, type ViewStyle } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress: () => void;
  style?: ViewStyle;
};

/**
 * Tier 3 shared mobile Chip — mirrors web `.chip` / `.chip-active` across Light & Dark modes.
 */
export function Chip({ label, selected = false, onPress, style }: ChipProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected && styles.chipActive,
        pressed && (selected ? styles.pressedActive : styles.pressedIdle),
        style,
      ]}
    >
      <Text
        variant="caption"
        color={selected ? colors.accentSoftFg : colors.textSecondary}
        style={selected ? styles.labelActive : styles.labelIdle}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const createStyles = (theme: AppTheme) => ({
  chip: {
    minHeight: 40,
    justifyContent: 'center' as const,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  chipActive: {
    backgroundColor: theme.colors.accentSoft,
    borderColor: theme.colors.accentPrimary,
  },
  pressedIdle: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  pressedActive: {
    backgroundColor: theme.colors.accentSoftHover,
  },
  labelIdle: {
    fontFamily: theme.fontFamilies.bodyMedium,
  },
  labelActive: {
    fontFamily: theme.fontFamilies.bodyBold,
  },
});
