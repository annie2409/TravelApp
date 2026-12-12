import { StyleSheet, View, type ViewStyle } from 'react-native';

import { Text } from '@/components/ui/Text';
import { theme } from '@/theme/tokens';

export type BadgeTone =
  | 'sage'
  | 'warm'
  | 'neutral'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info';

type BadgeProps = {
  label: string;
  tone?: BadgeTone;
  uppercase?: boolean;
  style?: ViewStyle;
};

/** Tier 3 shared mobile Badge — mirrors web `.badge-*` semantic pills. */
export function Badge({
  label,
  tone = 'sage',
  uppercase = true,
  style,
}: BadgeProps) {
  const palette = TONES[tone];
  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: palette.bg, borderColor: palette.border },
        style,
      ]}
    >
      <Text
        variant="eyebrow"
        color={palette.fg}
        style={uppercase ? styles.textUpper : styles.textNormal}
      >
        {label}
      </Text>
    </View>
  );
}

const TONES: Record<BadgeTone, { bg: string; fg: string; border: string }> = {
  sage: {
    bg: theme.colors.accentSoft,
    fg: theme.colors.accentSoftFg,
    border: theme.colors.accentSoftBorder,
  },
  warm: {
    bg: theme.colors.warmSoft,
    fg: theme.colors.warmSoftFg,
    border: theme.colors.warmSoftBorder,
  },
  neutral: {
    bg: theme.colors.surfaceSubtle,
    fg: theme.colors.textSecondary,
    border: theme.colors.border,
  },
  success: {
    bg: theme.colors.status.success.bg,
    fg: theme.colors.status.success.fg,
    border: theme.colors.status.success.border,
  },
  warning: {
    bg: theme.colors.status.warning.bg,
    fg: theme.colors.status.warning.fg,
    border: theme.colors.status.warning.border,
  },
  danger: {
    bg: theme.colors.status.danger.bg,
    fg: theme.colors.status.danger.fg,
    border: theme.colors.status.danger.border,
  },
  info: {
    bg: theme.colors.status.info.bg,
    fg: theme.colors.status.info.fg,
    border: theme.colors.status.info.border,
  },
};

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 3,
    borderRadius: theme.radii.full,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  textUpper: {
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 0.6,
  },
  textNormal: {
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0,
    textTransform: 'none',
  },
});
