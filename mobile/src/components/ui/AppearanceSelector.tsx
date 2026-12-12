import { Pressable, View, type ViewStyle } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme, ThemeMode } from '@/theme/tokens';

const OPTIONS: { id: ThemeMode; label: string; hint: string }[] = [
  { id: 'system', label: 'System', hint: 'Matches your device appearance' },
  { id: 'light', label: 'Light', hint: 'Warm linen & botanical sage' },
  { id: 'dark', label: 'Dark', hint: 'Deep botanical pine for low light' },
];

type AppearanceSelectorProps = {
  compact?: boolean;
  style?: ViewStyle;
};

export function AppearanceSelector({
  compact = false,
  style,
}: AppearanceSelectorProps) {
  const { mode, scheme, colors, setMode } = useTheme();
  const styles = useThemedStyles(createStyles);
  const activeOption = OPTIONS.find((o) => o.id === mode) ?? OPTIONS[0];

  return (
    <View style={[styles.wrap, style]}>
      {compact ? (
        <View style={styles.compactHeader}>
          <Text variant="label" color={colors.textSecondary}>
            Appearance
          </Text>
          <Text variant="caption" color={colors.textMuted}>
            {mode === 'system' ? `System (${scheme})` : activeOption.label}
          </Text>
        </View>
      ) : null}

      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Appearance"
        style={styles.track}
      >
        {OPTIONS.map((option) => {
          const selected = mode === option.id;
          return (
            <Pressable
              key={option.id}
              accessibilityRole="radio"
              accessibilityLabel={`${option.label} appearance`}
              accessibilityState={{ selected, checked: selected }}
              onPress={() => setMode(option.id)}
              style={({ pressed }) => [
                styles.segment,
                selected && styles.segmentActive,
                pressed && !selected && styles.segmentPressed,
              ]}
            >
              <Text
                variant={selected ? 'button' : 'caption'}
                color={selected ? colors.accentPrimaryFg : colors.textSecondary}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {!compact ? (
        <Text variant="caption" color={colors.textMuted}>
          {activeOption.hint}
          {mode === 'system' ? ` (currently ${scheme})` : ''}
        </Text>
      ) : null}
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  wrap: {
    gap: theme.spacing.sm,
  },
  compactHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
  },
  track: {
    flexDirection: 'row' as const,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    backgroundColor: theme.colors.surfaceSubtle,
    padding: 3,
    gap: 4,
  },
  segment: {
    flex: 1,
    minHeight: 38,
    borderRadius: theme.radii.sm,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 6,
  },
  segmentActive: {
    backgroundColor: theme.colors.accentPrimary,
    ...theme.shadows.xs,
  },
  segmentPressed: {
    backgroundColor: theme.colors.accentSoft,
  },
});
