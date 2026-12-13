import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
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
import { CollaboratorInviteModal } from '@/features/trips/CollaboratorInviteModal';
import { CreateTripModal } from '@/features/trips/CreateTripModal';
import { formatTripDates } from '@/features/trips/formatTripDates';
import { ShareTripModal } from '@/features/trips/ShareTripModal';
import { VotingPanel } from '@/features/voting/VotingPanel';
import { tripsApi } from '@/lib/api/trips';
import { useCollabStore } from '@/lib/realtime/collabStore';
import { useTripRealtimeEnabled } from '@/lib/realtime/useTripRealtime';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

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
  initialInvite?: boolean;
};

export function TripWorkspaceScreen({
  tripId,
  initialTab,
  initialInvite = false,
}: TripWorkspaceScreenProps) {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const onlineUsers = useCollabStore((s) => s.onlineUsers);
  const joinRequests = useCollabStore((s) => s.joinRequests);
  const setJoinRequests = useCollabStore((s) => s.setJoinRequests);

  const { trip, snapshot, loading, error, source, refresh } =
    useActiveTripOffline(tripId);
  const [tab, setTab] = useState<Tab>(() => normalizeTab(initialTab));
  const [activeSheet, setActiveSheet] = useState<
    'share' | 'invite' | 'editTrip' | null
  >(initialInvite ? 'invite' : null);
  const offline = source === 'cache';
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  useTripRealtimeEnabled(tripId, !offline);

  useEffect(() => {
    setTab(normalizeTab(initialTab));
  }, [initialTab]);

  useEffect(() => {
    if (initialInvite) setActiveSheet('invite');
  }, [initialInvite]);

  useEffect(() => {
    if (!tripId || offline) return;
    let active = true;
    tripsApi
      .listJoinRequests(tripId)
      .then((res) => {
        if (active) setJoinRequests(res.data);
      })
      .catch(() => {
        // ignore transient network errors
      });
    return () => {
      active = false;
    };
  }, [offline, setJoinRequests, tripId]);

  if (loading) {
    return (
      <Screen>
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} size="large" />
        </View>
      </Screen>
    );
  }

  if (!trip) {
    return (
      <Screen>
        <View style={styles.center}>
          <Text variant="subheading" color={colors.textSecondary}>
            Trip unavailable
          </Text>
          <Text variant="caption" color={colors.textMuted}>
            {error || 'This trip could not be loaded.'}
          </Text>
          <Pressable onPress={() => router.replace('/dashboard')}>
            <Text variant="caption" color={colors.accentText}>
              Back to dashboard
            </Text>
          </Pressable>
        </View>
      </Screen>
    );
  }

  const dates = formatTripDates(trip.startDate, trip.endDate);
  const pendingCount = joinRequests.length;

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
              <Text variant="caption" color={colors.accentText}>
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
                <Text variant="caption" color={colors.accentText}>
                  Places
                </Text>
              </Pressable>
              <NotificationBell />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Profile and settings"
                onPress={() => router.push('/profile')}
                hitSlop={8}
              >
                <Text variant="caption" color={colors.accentText}>
                  Settings
                </Text>
              </Pressable>
            </View>
          </View>
          <Text variant="heading" style={styles.tripName}>
            {trip.name}
          </Text>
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
          <View style={styles.shareActionsRow}>
            {!offline ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Edit trip details and dates"
                onPress={() => setActiveSheet('editTrip')}
                style={styles.sharePill}
              >
                <Text variant="caption" color={colors.textPrimary}>
                  Edit trip
                </Text>
              </Pressable>
            ) : null}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Share read-only trip link"
              onPress={() => setActiveSheet('share')}
              style={styles.sharePill}
            >
              <Text variant="caption" color={colors.textPrimary}>
                Share
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Invite collaborators"
              onPress={() => setActiveSheet('invite')}
              style={styles.invitePill}
            >
              <Text variant="caption" color={colors.accentSoftFg}>
                Invite
              </Text>
              {pendingCount > 0 ? (
                <View style={styles.pendingBadge}>
                  <Text
                    variant="caption"
                    color={colors.status.warning.solidFg}
                    style={styles.pendingBadgeText}
                  >
                    {String(pendingCount)}
                  </Text>
                </View>
              ) : null}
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
                  tab === t.id ? colors.accentText : colors.textSecondary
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

        <ShareTripModal
          visible={activeSheet === 'share'}
          trip={trip}
          items={snapshot?.itinerary ?? []}
          onClose={() => setActiveSheet(null)}
          onSwitchToInvite={() => setActiveSheet('invite')}
        />

        <CollaboratorInviteModal
          visible={activeSheet === 'invite'}
          trip={trip}
          onClose={() => setActiveSheet(null)}
          onMembersChanged={refresh}
        />

        <CreateTripModal
          visible={activeSheet === 'editTrip'}
          trip={trip}
          onClose={() => setActiveSheet(null)}
          onUpdated={() => {
            void refresh();
          }}
        />
      </Screen>
    </TripCommentUnread>
  );
}

function OfflineTabHint({ label }: { label: string }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.center}>
      <Text variant="caption" color={colors.textMuted}>
        {label}
      </Text>
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  center: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing.md,
  },
  header: {
    paddingHorizontal: theme.spacing['2xl'],
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.lg,
    gap: theme.spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderSubtle,
  },
  headerNav: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
  },
  headerActions: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.md,
  },
  tripName: {
    marginTop: theme.spacing.sm,
  },
  shareActionsRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
    marginTop: theme.spacing.sm,
  },
  sharePill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderRadius: theme.radii.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 6,
    minHeight: 36,
  },
  invitePill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 6,
    backgroundColor: theme.colors.accentSoft,
    borderColor: theme.colors.accentSoftBorder,
    borderWidth: 1,
    borderRadius: theme.radii.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 6,
    minHeight: 36,
  },
  pendingBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.status.warning.solid,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: 4,
  },
  pendingBadgeText: {
    fontSize: 10,
    fontWeight: '700' as const,
    lineHeight: 13,
  },
  tabs: {
    flexDirection: 'row' as const,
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
