import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { theme } from '@/theme/tokens';

import { TripMapScreen } from './TripMapScreen';
import { useTripMapItems } from './useTripMapItems';

type TripMapPanelProps = {
  tripId: string;
  tripStartDate?: string | null;
};

/**
 * Trip workspace map tab: loads itinerary (+ place coords when needed)
 * and renders the shared map shell without stub demo pins.
 */
export function TripMapPanel({ tripId, tripStartDate }: TripMapPanelProps) {
  const { items, loading, error, reload } = useTripMapItems(tripId);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={theme.colors.accent} size="large" />
      </View>
    );
  }

  if (error && !items) {
    return (
      <View style={styles.center}>
        <Text variant="subheading" color={theme.colors.textSecondary}>
          Map unavailable
        </Text>
        <Text variant="caption" color={theme.colors.textMuted}>
          {error}
        </Text>
        <Pressable accessibilityRole="button" onPress={reload} hitSlop={8}>
          <Text variant="caption" color={theme.colors.sand[300]}>
            Retry
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <TripMapScreen
      tripId={tripId}
      items={items ?? []}
      tripStartDate={tripStartDate}
      embedded
    />
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.md,
    padding: theme.spacing['2xl'],
  },
});
