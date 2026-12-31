import {
  ActivityIndicator,
  Pressable,
  Text,
  type PressableProps,
  type ViewStyle,
} from 'react-native';

import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'soft'
  | 'warm'
  | 'ghost'
  | 'danger';

type ButtonProps = Omit<PressableProps, 'style'> & {
  label: string;
  variant?: ButtonVariant;
  loading?: boolean;
  style?: ViewStyle;
};

/**
 * Tier 3 shared mobile Button — mirrors web `.btn-primary`, `.btn-secondary`,
 * `.btn-soft`, `.btn-warm`, `.btn-ghost`, and `.btn-danger` across Light & Dark modes.
 */
export function Button({
  label,
  variant = 'primary',
  loading = false,
  disabled,
  style,
  ...rest
}: ButtonProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const isDisabled = Boolean(disabled || loading);

  const variantStyleMap: Record<ButtonVariant, ViewStyle> = {
    primary: styles.variantPrimary,
    secondary: styles.variantSecondary,
    soft: styles.variantSoft,
    warm: styles.variantWarm,
    ghost: styles.variantGhost,
    danger: styles.variantDanger,
  };

  const pressedStyleMap: Record<ButtonVariant, ViewStyle> = {
    primary: styles.pressedPrimary,
    secondary: styles.pressedSecondary,
    soft: styles.pressedSoft,
    warm: styles.pressedWarm,
    ghost: styles.pressedGhost,
    danger: styles.pressedDanger,
  };

  const labelColorMap: Record<ButtonVariant, string> = {
    primary: colors.accentPrimaryFg,
    secondary: colors.textPrimary,
    soft: colors.accentSoftFg,
    warm: colors.warmSoftFg,
    ghost: colors.accentText,
    danger: colors.status.danger.fg,
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        variantStyleMap[variant],
        pressed && !isDisabled && pressedStyleMap[variant],
        pressed && !isDisabled && styles.pressedScale,
        isDisabled &&
          (variant === 'ghost' ? styles.disabledGhost : styles.disabledSolid),
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator
          color={
            isDisabled
              ? colors.disabledFg
              : variant === 'primary'
                ? colors.accentPrimaryFg
                : variant === 'danger'
                  ? colors.status.danger.fg
                  : colors.accentText
          }
        />
      ) : (
        <Text
          style={[
            styles.label,
            { color: isDisabled ? colors.disabledFg : labelColorMap[variant] },
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const createStyles = (theme: AppTheme) => ({
  base: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing.sm,
    minHeight: 44,
    maxWidth: '100%' as const,
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: 10,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  pressedScale: {
    transform: [{ scale: 0.98 }],
  },
  disabledSolid: {
    backgroundColor: theme.colors.disabledBg,
    borderColor: theme.colors.disabledBorder,
  },
  disabledGhost: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
  },
  label: {
    ...theme.typography.button,
    textAlign: 'center' as const,
    flexShrink: 1,
  },
  variantPrimary: {
    backgroundColor: theme.colors.accentPrimary,
    borderColor: theme.colors.accentPrimary,
  },
  variantSecondary: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.lg,
  },
  variantSoft: {
    backgroundColor: theme.colors.accentSoft,
    borderColor: theme.colors.accentSoftBorder,
    paddingHorizontal: theme.spacing.lg,
  },
  variantWarm: {
    backgroundColor: theme.colors.warmSoft,
    borderColor: theme.colors.warmSoftBorder,
    paddingHorizontal: theme.spacing.lg,
  },
  variantGhost: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    paddingHorizontal: theme.spacing.lg,
  },
  variantDanger: {
    backgroundColor: theme.colors.status.danger.bg,
    borderColor: theme.colors.status.danger.border,
    paddingHorizontal: theme.spacing.lg,
  },
  pressedPrimary: {
    backgroundColor: theme.colors.accentPrimaryHover,
    borderColor: theme.colors.accentPrimaryHover,
  },
  pressedSecondary: {
    backgroundColor: theme.colors.surfaceSubtle,
    borderColor: theme.colors.borderStrong,
  },
  pressedSoft: {
    backgroundColor: theme.colors.accentSoftHover,
  },
  pressedWarm: {
    backgroundColor: theme.colors.warmSoftHover,
  },
  pressedGhost: {
    backgroundColor: theme.colors.accentSoft,
  },
  pressedDanger: {
    backgroundColor: theme.colors.status.danger.bgHover,
  },
});
