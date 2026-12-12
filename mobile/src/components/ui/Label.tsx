import { StyleSheet } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';

type LabelProps = {
  children: string;
};

/** Mirrors web `.label` — uppercase tracking-wide secondary. */
export function Label({ children }: LabelProps) {
  const { colors } = useTheme();
  return (
    <Text variant="label" color={colors.textSecondary} style={styles.label}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  label: {
    marginBottom: 6,
  },
});
