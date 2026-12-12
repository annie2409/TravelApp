import { View, type ViewStyle } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme, ThemeColors } from '@/theme/tokens';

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

function getBadgeTonePalette(
  colors: ThemeColors,
  tone: BadgeTone
): { bg: string; fg: string; border: string } {
  switch (tone) {
    case 'warm':
      return {
        bg: colors.warmSoft,
        fg: colors.warmSoftFg,
        border: colors.warmSoftBorder,
      };
    case 'neutral':
      return {
        bg: colors.surfaceSubtle,
        fg: colors.textSecondary,
        border: colors.border,
      };
    case 'success':
      return {
        bg: colors.status.success.bg,
        fg: colors.status.success.fg,
        border: colors.status.success.border,
      };
    case 'warning':
      return {
        bg: colors.status.warning.bg,
        fg: colors.status.warning.fg,
        border: colors.status.warning.border,
      };
    case 'danger':
      return {
        bg: colors.status.danger.bg,
        fg: colors.status.danger.fg,
        border: colors.status.danger.border,
      };
    case 'info':
      return {
        bg: colors.status.info.bg,
        fg: colors.status.info.fg,
        border: colors.status.info.border,
      };
    case 'sage':
    default:
      return {
        bg: colors.accentSoft,
        fg: colors.accentSoftFg,
        border: colors.accentSoftBorder,
      };
  }
}

/** Tier 3 shared mobile Badge — mirrors web `.badge-*` semantic pills across Light & Dark modes. */
export function Badge({
  label,
  tone = 'sage',
  uppercase = true,
  style,
}: BadgeProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const palette = getBadgeTonePalette(colors, tone);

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

const createStyles = (theme: AppTheme) => ({
  badge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 3,
    borderRadius: theme.radii.full,
    borderWidth: 1,
    alignSelf: 'flex-start' as const,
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
    textTransform: 'none' as const,
  },
});
