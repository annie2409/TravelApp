import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type PressableProps,
  type ViewStyle,
} from 'react-native';

import { theme } from '@/theme/tokens';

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
 * `.btn-soft`, `.btn-warm`, `.btn-ghost`, and `.btn-danger`.
 */
export function Button({
  label,
  variant = 'primary',
  loading = false,
  disabled,
  style,
  ...rest
}: ButtonProps) {
  const isDisabled = Boolean(disabled || loading);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        variantStyles[variant],
        pressed && !isDisabled && pressedStyles[variant],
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
              ? theme.colors.disabledFg
              : variant === 'primary'
                ? theme.colors.accentPrimaryFg
                : variant === 'danger'
                  ? theme.colors.status.danger.fg
                  : theme.colors.accentText
          }
        />
      ) : (
        <Text
          style={[
            styles.label,
            labelStyles[variant],
            isDisabled && styles.disabledLabel,
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    minHeight: 44,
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
  },
  disabledLabel: {
    color: theme.colors.disabledFg,
  },
});

const variantStyles = StyleSheet.create({
  primary: {
    backgroundColor: theme.colors.accentPrimary,
    borderColor: theme.colors.accentPrimary,
  },
  secondary: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.lg,
  },
  soft: {
    backgroundColor: theme.colors.accentSoft,
    borderColor: theme.colors.accentSoftBorder,
    paddingHorizontal: theme.spacing.lg,
  },
  warm: {
    backgroundColor: theme.colors.warmSoft,
    borderColor: theme.colors.warmSoftBorder,
    paddingHorizontal: theme.spacing.lg,
  },
  ghost: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    paddingHorizontal: theme.spacing.lg,
  },
  danger: {
    backgroundColor: theme.colors.status.danger.bg,
    borderColor: theme.colors.status.danger.border,
    paddingHorizontal: theme.spacing.lg,
  },
});

const pressedStyles = StyleSheet.create({
  primary: {
    backgroundColor: theme.colors.accentPrimaryHover,
    borderColor: theme.colors.accentPrimaryHover,
  },
  secondary: {
    backgroundColor: theme.colors.surfaceSubtle,
    borderColor: theme.colors.borderStrong,
  },
  soft: {
    backgroundColor: theme.colors.accentSoftHover,
  },
  warm: {
    backgroundColor: theme.colors.warmSoftHover,
  },
  ghost: {
    backgroundColor: theme.colors.accentSoft,
  },
  danger: {
    backgroundColor: '#F5CFC8',
  },
});

const labelStyles = StyleSheet.create({
  primary: {
    color: theme.colors.accentPrimaryFg,
  },
  secondary: {
    color: theme.colors.textPrimary,
  },
  soft: {
    color: theme.colors.accentSoftFg,
  },
  warm: {
    color: theme.colors.warmSoftFg,
  },
  ghost: {
    color: theme.colors.accentText,
  },
  danger: {
    color: theme.colors.status.danger.fg,
  },
});
