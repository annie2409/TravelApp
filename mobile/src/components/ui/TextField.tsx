import { StyleSheet, TextInput, type TextInputProps, View } from 'react-native';

import { Label } from '@/components/ui/Label';
import { theme } from '@/theme/tokens';

type TextFieldProps = TextInputProps & {
  label: string;
};

/** Mirrors web `.input` + `.label`. */
export function TextField({ label, style, ...rest }: TextFieldProps) {
  return (
    <View style={styles.wrap}>
      <Label>{label}</Label>
      <TextInput
        placeholderTextColor={theme.colors.textMuted}
        style={[styles.input, style]}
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
    backgroundColor: theme.colors.background,
    color: theme.colors.textPrimary,
  },
});
