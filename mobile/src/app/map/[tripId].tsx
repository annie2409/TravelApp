import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

import { Screen } from '@/components/Screen';
import { Text } from '@/components/ui/Text';
import { TripMapScreen } from '@/features/map';
import { useTripMapItems } from '@/features/map/useTripMapItems';
import { tripsApi } from '@/lib/api/trips';
import { STUB_TRIP_ID } from '@/lib/maps';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';
import type { Trip } from '@/types/trip';

/**
 * Standalone map route. `/map/demo` uses stub pins; real trip ids load
 * itinerary (+ place coords) the same way as the workspace Map tab.
 */
export default function TripMapRoute() {
  const params = useLocalSearchParams<{
    tripId?: string | string[];
    theme?: string | string[];
  }>();
  const { setMode } = useTheme();
  const raw = params.tripId;
  const rawTheme = Array.isArray(params.theme) ? params.theme[0] : params.theme;
  const tripId = (Array.isArray(raw) ? raw[0] : raw) || STUB_TRIP_ID;
  const isDemo = tripId === STUB_TRIP_ID;

  useEffect(() => {
    if (rawTheme === 'light' || rawTheme === 'dark' || rawTheme === 'system') {
      setMode(rawTheme);
    }
  }, [rawTheme, setMode]);

  if (isDemo) {
    return <TripMapScreen tripId={STUB_TRIP_ID} />;
  }

  return <LiveTripMapRoute key={tripId} tripId={tripId} />;
}

function LiveTripMapRoute({ tripId }: { tripId: string }) {
  const { items, loading, error, onReorder } = useTripMapItems(tripId);
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [trip, setTrip] = useState<Trip>();

  useEffect(() => {
    let active = true;
    void tripsApi.get(tripId).then(({ data }) => {
      if (active) setTrip(data);
    }).catch(() => {
      // Keep map pins available without sequencing if trip settings cannot be loaded.
    });
    return () => { active = false; };
  }, [tripId]);

  if (loading) {
    return (
      <Screen>
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} size="large" />
        </View>
      </Screen>
    );
  }

  if (error && !items) {
    return (
      <Screen>
        <View style={styles.center}>
          <Text variant="subheading" color={colors.textSecondary}>
            Map unavailable
          </Text>
          <Text variant="caption" color={colors.textMuted}>
            {error}
          </Text>
        </View>
      </Screen>
    );
  }

  return (
    <TripMapScreen
      tripId={tripId}
      items={items ?? []}
      tripStartDate={trip?.startDate}
      defaultMode={trip?.defaultTransportMode}
      onReorder={trip ? onReorder : undefined}
    />
  );
}

const createStyles = (theme: AppTheme) => ({
  center: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing.md,
    padding: theme.spacing['2xl'],
  },
});
