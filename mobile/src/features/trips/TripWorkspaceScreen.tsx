import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';

import { Screen } from '@/components/Screen';
import { Text } from '@/components/ui/Text';
import { ItineraryPanel } from '@/features/itinerary/ItineraryPanel';
import { formatTripDates } from '@/features/trips/formatTripDates';
import { getApiErrorMessage } from '@/lib/api/result';
import { tripsApi } from '@/lib/api/trips';
import type { Trip } from '@/types/trip';
import { theme } from '@/theme/tokens';

type Tab = 'itinerary' | 'map' | 'voting' | 'chat';

const TABS: { id: Tab; label: string; ready: boolean }[] = [
  { id: 'itinerary', label: 'Itinerary', ready: true },
  { id: 'map', label: 'Map', ready: false },
  { id: 'voting', label: 'Voting', ready: false },
  { id: 'chat', label: 'Chat', ready: false },
];

type TripWorkspaceScreenProps = {
  tripId: string;
};

export function TripWorkspaceScreen({ tripId }: TripWorkspaceScreenProps) {
  const router = useRouter();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('itinerary');

  const loadTrip = useCallback(async () => {
    try {
      const res = await tripsApi.get(tripId);
      setTrip(res.data);
      setError('');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load trip'));
      setTrip(null);
    } finally {
      setLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    setLoading(true);
    void loadTrip();
  }, [loadTrip]);

  if (loading) {
    return (
      <Screen>
        <View style={styles.center}>
          <ActivityIndicator color={theme.colors.accent} size="large" />
        </View>
      </Screen>
    );
  }

  if (!trip) {
    return (
      <Screen>
        <View style={styles.center}>
          <Text variant="subheading" color={theme.colors.textSecondary}>
            Trip unavailable
          </Text>
          <Text variant="caption" color={theme.colors.textMuted}>
            {error || 'This trip could not be loaded.'}
          </Text>
          <Pressable onPress={() => router.replace('/dashboard')}>
            <Text variant="caption" color={theme.colors.sand[300]}>
              Back to dashboard
            </Text>
          </Pressable>
        </View>
      </Screen>
    );
  }

  const dates = formatTripDates(trip.startDate, trip.endDate);

  return (
    <Screen inset={false}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.replace('/dashboard')}
          hitSlop={8}
        >
          <Text variant="caption" color={theme.colors.sand[300]}>
            ← Trips
          </Text>
        </Pressable>
        <Text variant="heading" style={styles.tripName}>
          {trip.name}
        </Text>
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
        <Text variant="caption" color={theme.colors.textMuted}>
          Invite · {trip.inviteCode}
        </Text>
      </View>

      <View style={styles.tabs}>
        {TABS.map((t) => (
          <Pressable
            key={t.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === t.id }}
            onPress={() => setTab(t.id)}
            style={[styles.tab, tab === t.id && styles.tabActive]}
          >
            <Text
              variant="caption"
              color={
                tab === t.id
                  ? theme.colors.textPrimary
                  : theme.colors.textMuted
              }
            >
              {t.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.body}>
        {tab === 'itinerary' ? (
          <ItineraryPanel tripId={tripId} />
        ) : (
          <View style={styles.placeholder}>
            <Text variant="subheading" color={theme.colors.textSecondary}>
              {TABS.find((t) => t.id === tab)?.label} coming soon
            </Text>
            <Text variant="caption" color={theme.colors.textMuted}>
              Owned by a parallel mobile workstream — itinerary is ready here.
            </Text>
          </View>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.md,
  },
  header: {
    paddingHorizontal: theme.spacing['2xl'],
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.lg,
    gap: theme.spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  tripName: {
    marginTop: theme.spacing.sm,
  },
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: theme.spacing.lg,
    gap: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  tab: {
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: theme.colors.sand[400],
  },
  body: {
    flex: 1,
  },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing['2xl'],
    gap: theme.spacing.sm,
  },
});
