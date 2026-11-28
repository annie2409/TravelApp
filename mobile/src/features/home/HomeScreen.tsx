import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { BrandMark } from '@/components/brand/BrandMark';
import { Screen } from '@/components/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { useAuthStore } from '@/features/auth/authStore';
import { theme } from '@/theme/tokens';

const betaMilestones = [
  'Supabase auth shell',
  'Places library',
  'Trips dashboard',
  'Trip workspace',
  'Realtime + offline read',
] as const;

export function HomeScreen() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const clearAuth = useAuthStore((s) => s.clearAuth);

  return (
    <Screen scroll>
      <View style={styles.hero}>
        <BrandMark size="md" />
        <Text variant="title" style={styles.headline}>
          Your trips
        </Text>
        <Text variant="body" color={theme.colors.textSecondary}>
          Signed in as {user?.name ?? 'traveler'} ({user?.email ?? '—'}).
          Next slice: trips dashboard + invite join.
        </Text>
      </View>

      <Button
        label="Saved places"
        onPress={() => router.push('/places')}
        style={styles.placesCta}
      />

      <Card style={styles.card}>
        <Text variant="subheading" style={styles.cardTitle}>
          First beta path
        </Text>
        {betaMilestones.map((milestone, index) => (
          <View key={milestone} style={styles.row}>
            <View
              style={[
                styles.dot,
                index <= 1 ? styles.dotDone : null,
              ]}
            />
            <Text
              variant="body"
              color={
                index <= 1
                  ? theme.colors.textPrimary
                  : theme.colors.textSecondary
              }
            >
              {milestone}
              {index <= 1 ? ' ✓' : ''}
            </Text>
          </View>
        ))}
      </Card>

      <Button
        label="Sign out"
        variant="ghost"
        onPress={() => {
          void clearAuth();
        }}
        style={styles.signOut}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    gap: theme.spacing.md,
    marginTop: theme.spacing['2xl'],
    marginBottom: theme.spacing['2xl'],
    alignItems: 'flex-start',
  },
  headline: {
    marginTop: theme.spacing.sm,
  },
  placesCta: {
    marginBottom: theme.spacing['2xl'],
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
    backgroundColor: theme.colors.border,
  },
  dotDone: {
    backgroundColor: theme.colors.accent,
  },
  signOut: {
    marginTop: theme.spacing['2xl'],
  },
});
