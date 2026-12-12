import { Pressable, StyleSheet, type ViewStyle } from 'react-native';

import { Text } from '@/components/ui/Text';
import { theme } from '@/theme/tokens';

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress: () => void;
  style?: ViewStyle;
};

/**
 * Tier 3 shared mobile Chip — mirrors web `.chip` / `.chip-active`.
 * Uses `accentSoft` (#DCEBE6) + `accentSoftFg` (#1B3935, 10.14:1) + `accentPrimary` border
 * so light-sage active chips never regress to white-on-light-green.
 */
export function Chip({ label, selected = false, onPress, style }: ChipProps) {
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
        color={selected ? theme.colors.accentSoftFg : theme.colors.textSecondary}
        style={selected ? styles.labelActive : styles.labelIdle}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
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
