import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

import { Screen } from '@/components/Screen';
import { Text } from '@/components/ui/Text';
import { TripMapScreen } from '@/features/map';
import { useTripMapItems } from '@/features/map/useTripMapItems';
import { STUB_TRIP_ID } from '@/lib/maps';
import { theme } from '@/theme/tokens';

/**
 * Standalone map route. `/map/demo` uses stub pins; real trip ids load
 * itinerary (+ place coords) the same way as the workspace Map tab.
 */
export default function TripMapRoute() {
  const params = useLocalSearchParams<{ tripId?: string | string[] }>();
  const raw = params.tripId;
  const tripId = (Array.isArray(raw) ? raw[0] : raw) || STUB_TRIP_ID;
  const isDemo = tripId === STUB_TRIP_ID;

  if (isDemo) {
    return <TripMapScreen tripId={STUB_TRIP_ID} />;
  }

  return <LiveTripMapRoute tripId={tripId} />;
}

function LiveTripMapRoute({ tripId }: { tripId: string }) {
  const { items, loading, error } = useTripMapItems(tripId);

  if (loading) {
    return (
      <Screen>
        <View style={styles.center}>
          <ActivityIndicator color={theme.colors.accent} size="large" />
        </View>
      </Screen>
    );
  }

  if (error && !items) {
    return (
      <Screen>
        <View style={styles.center}>
          <Text variant="subheading" color={theme.colors.textSecondary}>
            Map unavailable
          </Text>
          <Text variant="caption" color={theme.colors.textMuted}>
            {error}
          </Text>
        </View>
      </Screen>
    );
  }

  return <TripMapScreen tripId={tripId} items={items ?? []} />;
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
