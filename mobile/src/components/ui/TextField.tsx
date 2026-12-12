import { useState } from 'react';
import { TextInput, type TextInputProps, View } from 'react-native';

import { Label } from '@/components/ui/Label';
import { Text } from '@/components/ui/Text';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

type TextFieldProps = TextInputProps & {
  label: string;
  hint?: string;
};

/** Mirrors web `.input` + `.label` with >= 3:1 control border and visible focus ring. */
export function TextField({
  label,
  hint,
  style,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps) {
  const { colors, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrap}>
      {hint ? (
        <View style={styles.labelRow}>
          <Text variant="label" color={colors.textSecondary}>
            {label}
          </Text>
          <Text variant="caption" color={colors.textMuted}>
            {hint}
          </Text>
        </View>
      ) : (
        <Label>{label}</Label>
      )}
      <TextInput
        placeholderTextColor={colors.textMuted}
        selectionColor={colors.accentPrimary}
        keyboardAppearance={isDark ? 'dark' : 'light'}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[styles.input, focused && styles.inputFocused, style]}
        {...rest}
      />
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  wrap: {
    width: '100%' as const,
  },
  labelRow: {
    flexDirection: 'row' as const,
    alignItems: 'baseline' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing.sm,
    marginBottom: 6,
  },
  input: {
    ...theme.typography.bodySmall,
    width: '100%' as const,
    minHeight: 44,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: 10,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.inputBg,
    color: theme.colors.textPrimary,
  },
  inputFocused: {
    borderColor: theme.colors.focusRing,
    borderWidth: 1.5,
    backgroundColor: theme.colors.surface,
  },
});
