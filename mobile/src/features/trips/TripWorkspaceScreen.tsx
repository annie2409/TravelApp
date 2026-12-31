import { refreshReminders } from '@/features/reminders/store';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { Place } from '@/types/place';
import { useRouter } from 'expo-router';

import { ActionMenu, MenuAction } from '@/components/ui/ActionMenu';
import { ReminderSheet, TripNotificationAction } from '@/features/reminders/ReminderPicker';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/ui/Text';
import { ChatPanel } from '@/features/chat/ChatPanel';
import { PresenceBar } from '@/features/chat/PresenceBar';
import { TripCommentCounts } from '@/features/comments/TripCommentCounts';
import { useAuthStore } from '@/features/auth/authStore';
import { NotificationBell } from '@/features/notifications';
import { TripPlaces } from '@/features/places/TripPlaces';
import { TransportModeSheet } from '@/features/itinerary/TransportModeSheet';
import { resolveTransportMode, type TransportModeName } from '@/lib/dayRoutePlanner';
import { ItineraryPanel } from '@/features/itinerary/ItineraryPanel';
import { TripMapPanel } from '@/features/map';
import { OfflineBanner } from '@/features/offline';
import { useActiveTripOffline } from '@/features/offline/useActiveTripOffline';
import { CollaboratorInviteModal } from '@/features/trips/CollaboratorInviteModal';
import { CreateTripModal } from '@/features/trips/CreateTripModal';
import { useCopyItinerary } from './useCopyItinerary';
import { formatTripDates } from '@/features/trips/formatTripDates';
import { ShareTripModal } from '@/features/trips/ShareTripModal';
import { VotingPanel } from '@/features/voting/VotingPanel';
import { tripsApi } from '@/lib/api/trips';
import { useCollabStore } from '@/lib/realtime/collabStore';
import { useTripRealtimeEnabled } from '@/lib/realtime/useTripRealtime';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

type Tab = 'itinerary' | 'saved' | 'map' | 'voting' | 'chat';

const icons: Record<Tab, string> = {
  itinerary: 'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16M8 14h3m2 0h3M8 17h3',
  saved: 'M6 3h12v18l-6-4-6 4V3Z',
  map: 'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3V6Zm7-3v15m6-12v15',
  voting: 'M9 18c0-4-4-4-4-9a7 7 0 1 1 14 0c0 5-4 5-4 9H9Zm1 3h4',
  chat: 'M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2ZM8 9h8m-8 4h5',
};

const TABS: { id: Tab; label: string }[] = [
  { id: 'itinerary', label: 'Itinerary' },
  { id: 'saved', label: 'Saved' },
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
    raw === 'saved' ||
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
  const { copying, confirmCopy } = useCopyItinerary();
  const user = useAuthStore((s) => s.user);
  const onlineUsers = useCollabStore((s) => s.onlineUsers);
  const joinRequests = useCollabStore((s) => s.joinRequests);
  const setJoinRequests = useCollabStore((s) => s.setJoinRequests);

  const { trip, snapshot, loading, error, source, refresh, updateTransport } =
    useActiveTripOffline(tripId);
  const [mapDay, setMapDay] = useState<number>();
  const [plannedPlace, setPlannedPlace] = useState<Place>();
  const [tab, setTab] = useState<Tab>(() => normalizeTab(initialTab));
  const [activeSheet, setActiveSheet] = useState<
    'transport' | 'share' | 'invite' | 'editTrip' | 'notifications' | null
  >(initialInvite ? 'invite' : null);
  const [savingTransport, setSavingTransport] = useState(false);
  const offline = source === 'cache';
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  useTripRealtimeEnabled(tripId, !offline);
  useEffect(() => { if (trip) refreshReminders(); }, [trip]);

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

  const defaultMode = resolveTransportMode(trip.defaultTransportMode);
  async function saveTransport(mode: TransportModeName | null) {
    setActiveSheet(null);
    if (!mode || mode === defaultMode || offline || savingTransport) return;
    setSavingTransport(true);
    try {
      await tripsApi.update(tripId, { defaultTransportMode: mode });
      updateTransport(mode);
    } catch {
      Alert.alert('Default transport not saved', 'Check your connection and try again.');
    } finally {
      setSavingTransport(false);
    }
  }

  const dates = formatTripDates(trip.startDate, trip.endDate);
  const pendingCount = joinRequests.length;

  return (
    <TripCommentCounts key={`${user?.id}:${tripId}`} tripId={tripId}>
      <Screen inset={false}>
        <View style={styles.header}>
          <View style={styles.headerNav}>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.replace('/dashboard')}
              style={styles.navLink}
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
                style={styles.navLink}
              >
                <Text variant="caption" color={colors.accentText}>
                  My places
                </Text>
              </Pressable>
              <NotificationBell />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Profile and settings"
                onPress={() => router.push('/profile')}
                style={styles.navLink}
              >
                <Text variant="caption" color={colors.accentText}>
                  Profile
                </Text>
              </Pressable>
            </View>
          </View>
          <View style={styles.titleRow}>
            <Text variant="heading" numberOfLines={2} style={styles.tripName}>
              {trip.name}
            </Text>
            <ActionMenu key={tripId} icon="settings" label="Trip settings" busy={savingTransport} count={pendingCount}>
              {(select) => (
                <>
                  {!offline && (
                    <MenuAction icon="edit" label="Edit trip details and dates"
                      onPress={() => select(() => setActiveSheet('editTrip'))} />
                  )}
                  {!offline && (
                    <MenuAction icon="map" label="Default transport" detail={defaultMode}
                      onPress={() => select(() => setActiveSheet('transport'))} />
                  )}
                  {user && !offline && (
                    <MenuAction icon="copy" label={copying ? 'Copying…' : 'Copy itinerary'}
                      detail="Create a private trip with the same days and stops."
                      disabled={copying || savingTransport}
                      onPress={() => select(() => confirmCopy(trip))} />
                  )}
                  <MenuAction icon="share" label="Share read-only trip link"
                    onPress={() => select(() => setActiveSheet('share'))} />
                  <MenuAction icon="invite" label="Invite collaborators"
                    detail={pendingCount ? `${pendingCount} pending ${pendingCount === 1 ? 'request' : 'requests'}` : 'Manage members and join requests'}
                    onPress={() => select(() => setActiveSheet('invite'))} />
                  <TripNotificationAction tripId={tripId}
                    onPress={() => select(() => setActiveSheet('notifications'))} />
                </>
              )}
            </ActionMenu>
          </View>
          {trip.destination || dates ? (
            <Text variant="caption" color={colors.textSecondary} numberOfLines={2}>
              {[trip.destination, dates].filter(Boolean).join('  ·  ')}
            </Text>
          ) : null}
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
              onPress={() => { setMapDay(undefined); setPlannedPlace(undefined); setTab(t.id); }}
              style={[styles.tab, tab === t.id && styles.tabActive]}
            >
              <Svg width={19} height={19} viewBox="0 0 24 24">
                <Path d={icons[t.id]} stroke={tab === t.id ? colors.accentSoftFg : colors.textSecondary}
                  strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round" fill="none" />
              </Svg>
              <Text variant="caption"
                style={tab === t.id ? styles.activeLabel : styles.tabLabel}
                color={tab === t.id ? colors.accentSoftFg : colors.textSecondary}
              >
                {t.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.body}>
          {tab === 'itinerary' ? (
            <ItineraryPanel onOpenSaved={() => setTab('saved')} onShowDayMap={day => { setMapDay(day); setTab('map'); }}
              defaultMode={defaultMode} tripId={tripId} trip={trip} initialPlace={plannedPlace}
              onFinishPlan={() => setPlannedPlace(undefined)} />
          ) : tab === 'saved' ? (
            offline || !user ? (
              <OfflineTabHint label="Saved places need a connection" />
            ) : (
              <TripPlaces key={user.id + tripId} userId={user.id} tripId={tripId}
                onPlan={(place) => { setPlannedPlace(place); setTab('itinerary'); }} />
            )
          ) : tab === 'map' ? (
            <TripMapPanel initialDay={mapDay} defaultMode={defaultMode} tripId={tripId} tripStartDate={trip.startDate} readOnly={offline || !user} />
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

        {activeSheet === 'transport' && !offline && (
          <TransportModeSheet title="Default transport" value={defaultMode}
            onSelect={saveTransport} onClose={() => setActiveSheet(null)} />
        )}
        {activeSheet === 'notifications' && (
          <ReminderSheet key={tripId} tripId={tripId} onClose={() => setActiveSheet(null)} />
        )}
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
    </TripCommentCounts>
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
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.xs,
    paddingBottom: theme.spacing.md,
    gap: theme.spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderSubtle,
  },
  headerNav: {
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
  },
  headerActions: {
    flexWrap: 'wrap' as const,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.md,
  },
  navLink: {
    minHeight: 44,
    minWidth: 44,
    justifyContent: 'center' as const,
  },
  titleRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
  },
  tripName: { flexGrow: 1, flexBasis: 116 },
  tabs: {
    flexDirection: 'row' as const,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    gap: theme.spacing.xs,
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderSubtle,
  },
  tab: {
    flex: 1,
    gap: theme.spacing.xs,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: theme.spacing.xs,
    minHeight: 48,
    borderRadius: theme.radii.lg,
  },
  tabActive: { backgroundColor: theme.colors.accentSoft },
  tabLabel: { fontFamily: theme.fontFamilies.bodyMedium, fontSize: 12, lineHeight: 16, textAlign: 'center' as const },
  activeLabel: { fontFamily: theme.fontFamilies.bodyBold, fontSize: 12, lineHeight: 16, textAlign: 'center' as const },
  body: {
    flex: 1,
  },
});
