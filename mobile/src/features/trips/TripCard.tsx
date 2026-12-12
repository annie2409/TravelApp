import { Pressable, StyleSheet, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { formatTripDates } from '@/features/trips/formatTripDates';
import type { Trip } from '@/types/trip';
import { theme } from '@/theme/tokens';

type TripCardProps = {
  trip: Trip;
  onPress: () => void;
  onDelete?: () => void;
  isOwner?: boolean;
  /** True when a fresh active-trip offline snapshot exists for this trip. */
  offlineAvailable?: boolean;
};

export function TripCard({
  trip,
  onPress,
  onDelete,
  isOwner,
  offlineAvailable,
}: TripCardProps) {
  const dates = formatTripDates(trip.startDate, trip.endDate);
  const itemCount = trip._count?.itineraryItems ?? 0;
  const memberCount = trip.members?.length ?? 0;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open trip ${trip.name}`}
      onPress={onPress}
      style={({ pressed }) => [pressed && styles.pressed]}
    >
      <Card style={styles.card}>
        <View style={styles.titleRow}>
          <Text variant="subheading" style={styles.title}>
            {trip.name}
          </Text>
          {offlineAvailable ? (
            <Badge label="Offline ready" tone="sage" />
          ) : null}
        </View>
        {trip.destination ? (
          <Text variant="caption" color={theme.colors.textSecondary}>
            {trip.destination}
          </Text>
        ) : null}
        {dates ? (
          <Text variant="caption" color={theme.colors.textMuted}>
            {dates}
          </Text>
        ) : null}

        <View style={styles.meta}>
          <Text variant="caption" color={theme.colors.textMuted}>
            {itemCount} {itemCount === 1 ? 'activity' : 'activities'}
          </Text>
          <Text variant="caption" color={theme.colors.textMuted}>
            ·
          </Text>
          <Text variant="caption" color={theme.colors.textMuted}>
            {memberCount} {memberCount === 1 ? 'member' : 'members'}
          </Text>
        </View>

        {isOwner && onDelete ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Delete trip ${trip.name}`}
            hitSlop={8}
            onPress={(e) => {
              e.stopPropagation?.();
              onDelete();
            }}
            style={styles.delete}
          >
            <Text variant="caption" color={theme.colors.status.danger.fg}>
              Delete
            </Text>
          </Pressable>
        ) : null}
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.92,
    transform: [{ scale: 0.99 }],
  },
  card: {
    gap: theme.spacing.xs,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
    marginBottom: 2,
  },
  title: {
    flexShrink: 1,
  },
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.sm,
  },
  delete: {
    alignSelf: 'flex-start',
    marginTop: theme.spacing.md,
  },
});
