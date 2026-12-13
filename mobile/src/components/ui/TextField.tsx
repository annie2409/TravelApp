import { useState } from 'react';
import { type TextInputProps, View } from 'react-native';

import { KeyboardAwareTextInput } from '@/components/keyboard/KeyboardAwareTextInput';
import { Label } from '@/components/ui/Label';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

type TextFieldProps = TextInputProps & {
  label: string;
};

/** Mirrors web `.input` + `.label` with >= 3:1 control border and visible focus ring. */
export function TextField({
  label,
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
      <Label>{label}</Label>
      <KeyboardAwareTextInput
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
