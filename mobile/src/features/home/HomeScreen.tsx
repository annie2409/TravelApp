import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { theme } from '@/theme/tokens';

const betaMilestones = [
  'Supabase auth shell',
  'Trips dashboard',
  'Trip workspace',
  'Realtime + offline read',
] as const;

export function HomeScreen() {
  return (
    <Screen>
      <View style={styles.hero}>
        <Text style={styles.eyebrow}>WanderSync mobile beta</Text>
        <Text style={styles.title}>Plan together, travel lighter.</Text>
        <Text style={styles.body}>
          This foundation shell is ready for the beta slices: auth, trips,
          collaboration, realtime updates, maps, and offline trip access.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>First beta path</Text>
        {betaMilestones.map((milestone) => (
          <View key={milestone} style={styles.row}>
            <View style={styles.dot} />
            <Text style={styles.rowText}>{milestone}</Text>
          </View>
        ))}
      </View>

      <Pressable accessibilityRole="button" style={styles.button}>
        <Text style={styles.buttonText}>Mobile scaffold ready</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    gap: theme.spacing.md,
    marginTop: theme.spacing.xxl,
    marginBottom: theme.spacing.xl,
  },
  eyebrow: {
    ...theme.typography.label,
    color: theme.colors.accentHover,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  title: {
    ...theme.typography.title,
    color: theme.colors.textPrimary,
  },
  body: {
    ...theme.typography.body,
    color: theme.colors.textSecondary,
  },
  card: {
    gap: theme.spacing.md,
    padding: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.xl,
    backgroundColor: theme.colors.surface,
  },
  cardTitle: {
    ...theme.typography.heading,
    color: theme.colors.textPrimary,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 9,
    backgroundColor: theme.colors.accent,
  },
  rowText: {
    ...theme.typography.body,
    color: theme.colors.textSecondary,
  },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
    marginTop: theme.spacing.xl,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.accent,
  },
  buttonText: {
    ...theme.typography.label,
    color: theme.colors.surface,
  },
});
