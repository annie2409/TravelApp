import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  Share,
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
import { NotificationBell } from '@/features/notifications';
import { ItineraryPanel } from '@/features/itinerary/ItineraryPanel';
import { TripMapPanel } from '@/features/map';
import { OfflineBanner } from '@/features/offline';
import { useActiveTripOffline } from '@/features/offline/useActiveTripOffline';
import { formatTripDates } from '@/features/trips/formatTripDates';
import { buildInviteUrl } from '@/features/trips/inviteLink';
import { VotingPanel } from '@/features/voting/VotingPanel';
import { useCollabStore } from '@/lib/realtime/collabStore';
import { useTripRealtimeEnabled } from '@/lib/realtime/useTripRealtime';
import { theme } from '@/theme/tokens';

type Tab = 'itinerary' | 'map' | 'voting' | 'chat';

const TABS: { id: Tab; label: string }[] = [
  { id: 'itinerary', label: 'Itinerary' },
  { id: 'map', label: 'Map' },
  { id: 'voting', label: 'Voting' },
  { id: 'chat', label: 'Chat' },
];

function normalizeTab(value?: string | string[]): Tab {
  const raw = Array.isArray(value) ? value[0] : value;
  if (
    raw === 'voting' ||
    raw === 'chat' ||
    raw === 'itinerary' ||
    raw === 'map'
  ) {
    return raw;
  }
  return 'itinerary';
}

type TripWorkspaceScreenProps = {
  tripId: string;
  initialTab?: string | string[];
};

export function TripWorkspaceScreen({
  tripId,
  initialTab,
}: TripWorkspaceScreenProps) {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const onlineUsers = useCollabStore((s) => s.onlineUsers);
  const { trip, snapshot, loading, error, source } = useActiveTripOffline(tripId);
  const [tab, setTab] = useState<Tab>(() => normalizeTab(initialTab));
  const offline = source === 'cache';

  useTripRealtimeEnabled(tripId, !offline);

  useEffect(() => {
    setTab(normalizeTab(initialTab));
  }, [initialTab]);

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
  const inviteUrl = buildInviteUrl(trip.inviteCode);

  const handleShareInvite = async () => {
    try {
      await Share.share({
        title: `Join ${trip.name} on WanderSync`,
        message: `Join "${trip.name}" on WanderSync:\n${inviteUrl}`,
      });
    } catch {
      Alert.alert('Share failed', 'Could not open the invite share sheet.');
    }
  };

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
            <View style={styles.headerActions}>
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
              <NotificationBell />
            </View>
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
          <View style={styles.inviteRow}>
            <Text variant="caption" color={theme.colors.textMuted}>
              Invite · {trip.inviteCode}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Share invite link"
              onPress={() => {
                void handleShareInvite();
              }}
              hitSlop={8}
            >
              <Text variant="caption" color={theme.colors.sand[300]}>
                Share
              </Text>
            </Pressable>
          </View>
        </View>

        {offline ? <OfflineBanner syncedAt={snapshot?.syncedAt} /> : null}

        {user && !offline ? (
          <PresenceBar users={onlineUsers} currentUserId={user.id} />
        ) : null}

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
                variant={tab === t.id ? 'button' : 'caption'}
                color={
                  tab === t.id
                    ? theme.colors.accentText
                    : theme.colors.textSecondary
                }
              >
                {t.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.body}>
          {tab === 'itinerary' ? (
            <ItineraryPanel tripId={tripId} trip={trip} />
          ) : tab === 'map' ? (
            <TripMapPanel tripId={tripId} tripStartDate={trip.startDate} />
          ) : tab === 'voting' ? (
            offline ? (
              <OfflineTabHint label="Voting needs a connection" />
            ) : (
              <VotingPanel tripId={tripId} />
            )
          ) : offline ? (
            <OfflineTabHint label="Chat needs a connection" />
          ) : (
            <ChatPanel tripId={tripId} />
          )}
        </View>
      </Screen>
    </TripCommentUnread>
  );
}

function OfflineTabHint({ label }: { label: string }) {
  return (
    <View style={styles.center}>
      <Text variant="caption" color={theme.colors.textMuted}>
        {label}
      </Text>
    </View>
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  tripName: {
    marginTop: theme.spacing.sm,
  },
  inviteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: theme.spacing.lg,
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderSubtle,
  },
  tab: {
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: theme.colors.accentPrimary,
  },
  body: {
    flex: 1,
  },
});
