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
import { ChatPanel } from '@/features/chat/ChatPanel';
import { PresenceBar } from '@/features/chat/PresenceBar';
import { TripCommentUnread } from '@/features/comments/TripCommentUnread';
import { useAuthStore } from '@/features/auth/authStore';
import { ItineraryPanel } from '@/features/itinerary/ItineraryPanel';
import { formatTripDates } from '@/features/trips/formatTripDates';
import { VotingPanel } from '@/features/voting/VotingPanel';
import { getApiErrorMessage } from '@/lib/api/result';
import { tripsApi } from '@/lib/api/trips';
import { useCollabStore } from '@/lib/realtime/collabStore';
import { useTripRealtime } from '@/lib/realtime/useTripRealtime';
import type { Trip } from '@/types/trip';
import { theme } from '@/theme/tokens';

type Tab = 'itinerary' | 'voting' | 'chat';

const TABS: { id: Tab | 'map'; label: string }[] = [
  { id: 'itinerary', label: 'Itinerary' },
  { id: 'map', label: 'Map' },
  { id: 'voting', label: 'Voting' },
  { id: 'chat', label: 'Chat' },
];

type TripWorkspaceScreenProps = {
  tripId: string;
};

export function TripWorkspaceScreen({ tripId }: TripWorkspaceScreenProps) {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const onlineUsers = useCollabStore((s) => s.onlineUsers);
  const [trip, setTrip] = useState<Trip | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('itinerary');

  useTripRealtime(tripId);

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
    <TripCommentUnread tripId={tripId}>
      <Screen inset={false}>
        <View style={styles.header}>
          <View style={styles.headerNav}>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.replace('/dashboard')}
              hitSlop={8}
            >
              <Text variant="caption" color={theme.colors.sand[300]}>
                ← Trips
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Saved places"
              onPress={() => router.push('/places')}
              hitSlop={8}
            >
              <Text variant="caption" color={theme.colors.sand[300]}>
                Places
              </Text>
            </Pressable>
          </View>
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

        {user ? (
          <PresenceBar users={onlineUsers} currentUserId={user.id} />
        ) : null}

        <View style={styles.tabs}>
          {TABS.map((t) => {
            const selected = t.id !== 'map' && tab === t.id;
            return (
              <Pressable
                key={t.id}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                onPress={() => {
                  if (t.id === 'map') {
                    router.push(`/map/${tripId}`);
                    return;
                  }
                  setTab(t.id);
                }}
                style={[styles.tab, selected && styles.tabActive]}
              >
                <Text
                  variant="caption"
                  color={
                    selected
                      ? theme.colors.textPrimary
                      : theme.colors.textMuted
                  }
                >
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.body}>
          {tab === 'itinerary' ? (
            <ItineraryPanel tripId={tripId} />
          ) : tab === 'voting' ? (
            <VotingPanel tripId={tripId} />
          ) : (
            <ChatPanel tripId={tripId} />
          )}
        </View>
      </Screen>
    </TripCommentUnread>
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
  headerNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
});
