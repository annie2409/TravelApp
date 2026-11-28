import { StyleSheet, View } from 'react-native';

import { BrandMark } from '@/components/brand/BrandMark';
import { Screen } from '@/components/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { theme } from '@/theme/tokens';

const betaMilestones = [
  'Supabase auth shell',
  'Trips dashboard',
  'Trip workspace',
  'Realtime + offline read',
] as const;

export function HomeScreen() {
  return (
    <Screen scroll>
      <View style={styles.hero}>
        <BrandMark size="lg" />
        <Text variant="muted" color={theme.colors.textMuted} style={styles.tagline}>
          Plan trips. Together.
        </Text>
        <Text variant="title" style={styles.headline}>
          Plan together, travel lighter.
        </Text>
        <Text variant="body" color={theme.colors.textSecondary}>
          This foundation shell is ready for the beta slices: auth, trips,
          collaboration, realtime updates, maps, and offline trip access.
        </Text>
      </View>

      <Card style={styles.card}>
        <Text variant="subheading" style={styles.cardTitle}>
          First beta path
        </Text>
        {betaMilestones.map((milestone) => (
          <View key={milestone} style={styles.row}>
            <View style={styles.dot} />
            <Text variant="body" color={theme.colors.textSecondary}>
              {milestone}
            </Text>
          </View>
        ))}
      </Card>

      <Button label="Continue to beta" style={styles.button} />
      <Button label="Join with invite" variant="ghost" style={styles.ghost} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    gap: theme.spacing.md,
    marginTop: theme.spacing['3xl'],
    marginBottom: theme.spacing['2xl'],
    alignItems: 'flex-start',
  },
  tagline: {
    marginTop: -theme.spacing.xs,
  },
  headline: {
    marginTop: theme.spacing.sm,
  },
  card: {
    gap: theme.spacing.md,
  },
  cardTitle: {
    marginBottom: theme.spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.accent,
  },
  button: {
    marginTop: theme.spacing['2xl'],
  },
  ghost: {
    marginTop: theme.spacing.sm,
  },
});
