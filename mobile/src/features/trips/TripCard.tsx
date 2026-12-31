import { Pressable, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { formatTripDates } from '@/features/trips/formatTripDates';
import type { Trip } from '@/types/trip';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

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
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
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
          <Text variant="caption" color={colors.textSecondary}>
            {trip.destination}
          </Text>
        ) : null}
        {dates ? (
          <Text variant="caption" color={colors.textMuted}>
            {dates}
          </Text>
        ) : null}

        <View style={styles.meta}>
          <Text variant="caption" color={colors.textMuted}>
            {itemCount} {itemCount === 1 ? 'activity' : 'activities'}
          </Text>
          <Text variant="caption" color={colors.textMuted}>
            ·
          </Text>
          <Text variant="caption" color={colors.textMuted}>
            {memberCount} {memberCount === 1 ? 'member' : 'members'}
          </Text>
        </View>

        {isOwner && onDelete ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Delete trip ${trip.name}`}
            hitSlop={4}
            onPress={(e) => {
              e.stopPropagation?.();
              onDelete();
            }}
            style={styles.delete}
          >
            <Text variant="caption" color={colors.status.danger.fg}>
              Delete
            </Text>
          </Pressable>
        ) : null}
      </Card>
    </Pressable>
  );
}

const createStyles = (theme: AppTheme) => ({
  pressed: {
    opacity: 0.92,
    transform: [{ scale: 0.99 }],
  },
  card: {
    padding: theme.spacing.lg,
    gap: theme.spacing.xs,
  },
  titleRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.xs,
  },
  title: {
    flexShrink: 1,
  },
  meta: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
    marginTop: theme.spacing.sm,
  },
  delete: {
    alignSelf: 'flex-start' as const,
    minWidth: 44,
    minHeight: 36,
    justifyContent: 'center' as const,
    marginTop: theme.spacing.xs,
  },
});
