import { useState } from 'react';
import { StyleSheet, TextInput, type TextInputProps, View } from 'react-native';

import { Label } from '@/components/ui/Label';
import { theme } from '@/theme/tokens';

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
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrap}>
      <Label>{label}</Label>
      <TextInput
        placeholderTextColor={theme.colors.textMuted}
        selectionColor={theme.colors.accentPrimary}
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

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
  },
  input: {
    ...theme.typography.bodySmall,
    width: '100%',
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
