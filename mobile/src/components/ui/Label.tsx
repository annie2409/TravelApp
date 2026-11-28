import { StyleSheet } from 'react-native';

import { Text } from '@/components/ui/Text';
import { theme } from '@/theme/tokens';

type LabelProps = {
  children: string;
};

/** Mirrors web `.label` — uppercase tracking-wide secondary. */
export function Label({ children }: LabelProps) {
  return (
    <Text variant="label" color={theme.colors.textSecondary} style={styles.label}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  label: {
    marginBottom: 6,
  },
});
