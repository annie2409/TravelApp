import { refreshReminders } from '@/features/reminders/store';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';

import { BrandMark } from '@/components/brand/BrandMark';
import { Screen } from '@/components/Screen';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { useAuthStore } from '@/features/auth/authStore';
import { NotificationBell } from '@/features/notifications';
import { CreateTripModal } from '@/features/trips/CreateTripModal';
import { JoinTripModal } from '@/features/trips/JoinTripModal';
import {
  clearPendingDestination,
  readPendingDestination,
} from '@/features/trips/pendingInvite';
import { TripCard } from '@/features/trips/TripCard';
import { getApiErrorMessage } from '@/lib/api/result';
import { tripsApi } from '@/lib/api/trips';
import { readActiveTripCache } from '@/lib/cache';
import type { Trip } from '@/types/trip';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

export function DashboardScreen() {
  const router = useRouter();
  const { width, fontScale } = useWindowDimensions();
  const user = useAuthStore((s) => s.user);
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [showJoin, setShowJoin] = useState(false);
  const [error, setError] = useState('');
  const [offlineTripId, setOfflineTripId] = useState<string | null>(null);

  const fetchTrips = useCallback(async () => {
    try {
      const res = await tripsApi.list();
      setTrips(res.data);
      refreshReminders();
      setError('');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load trips'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const refreshOfflineBadge = useCallback(async () => {
    const snap = await readActiveTripCache();
    setOfflineTripId(snap?.tripId ?? null);
  }, []);

  useEffect(() => {
    void fetchTrips();
    void refreshOfflineBadge();
  }, [fetchTrips, refreshOfflineBadge]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const pending = await readPendingDestination();
      if (!pending || cancelled) return;
      await clearPendingDestination();
      if (pending.kind === 'share') {
        router.replace(`/share/${encodeURIComponent(pending.token)}?requestJoin=1`);
        return;
      }
      router.replace(`/join/${encodeURIComponent(pending.code)}`);
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);

  const handleDelete = (trip: Trip) => {
    Alert.alert(
      'Delete trip?',
      'This permanently deletes itinerary items, messages, and suggestions.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              try {
                await tripsApi.delete(trip.id);
                setTrips((prev) => prev.filter((t) => t.id !== trip.id));
              } catch {
                Alert.alert(
                  'Could not delete',
                  'Only the trip owner can delete it.'
                );
              }
            })();
          },
        },
      ]
    );
  };

  return (
    <Screen inset={false}>
      <View style={styles.nav}>
        <BrandMark size="sm" showWordmark={width / fontScale >= 360} />
        <View style={styles.navActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Saved places"
            onPress={() => router.push('/places')}
            style={styles.navLink}
          >
            <Text variant="caption" color={colors.accentText}>
              Places
            </Text>
          </Pressable>
          <NotificationBell />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open profile"
            onPress={() => router.push('/profile')}
            style={[styles.navLink, styles.profile]}
          >
            <Text variant="caption" numberOfLines={1} color={colors.accentText}>
              {user?.name ?? 'Profile'}
            </Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={colors.accent}
            onRefresh={() => {
              setRefreshing(true);
              void fetchTrips();
              void refreshOfflineBadge();
            }}
          />
        }
      >
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text variant="title">Your Trips</Text>
            <Text variant="caption" color={colors.textMuted}>
              {trips.length} {trips.length === 1 ? 'trip' : 'trips'} planned
            </Text>
          </View>
          <View style={styles.headerButtons}>
            <Button
              label="Join"
              variant="secondary"
              onPress={() => setShowJoin(true)}
              style={styles.headerBtn}
            />
            <Button
              label="New Trip"
              onPress={() => setShowCreate(true)}
              style={styles.headerBtn}
            />
          </View>
        </View>

        {error ? (
          <Text variant="caption" color={colors.status.danger.fg} style={styles.error}>
            {error}
          </Text>
        ) : null}

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.accent} size="large" />
          </View>
        ) : trips.length === 0 ? (
          <View style={styles.empty}>
            <Text variant="subheading" color={colors.textSecondary}>
              No trips yet
            </Text>
            <Text
              variant="caption"
              color={colors.textMuted}
              style={styles.emptyHint}
            >
              Create your first trip or join one with an invite link
            </Text>
            <Button
              label="Plan your first trip"
              onPress={() => setShowCreate(true)}
            />
          </View>
        ) : (
          <View style={styles.list}>
            {trips.map((trip) => (
              <TripCard
                key={trip.id}
                trip={trip}
                isOwner={trip.ownerId === user?.id}
                offlineAvailable={trip.id === offlineTripId}
                onPress={() => router.push(`/trip/${trip.id}`)}
                onDelete={() => handleDelete(trip)}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <CreateTripModal
        visible={showCreate}
        onClose={() => setShowCreate(false)}
        onCreate={(trip) => {
          setShowCreate(false);
          setTrips((prev) => [trip, ...prev]);
          router.push(`/trip/${trip.id}`);
        }}
      />
      <JoinTripModal
        visible={showJoin}
        onClose={() => setShowJoin(false)}
        onJoined={(tripId) => {
          setShowJoin(false);
          router.push(`/trip/${tripId}`);
        }}
      />
    </Screen>
  );
}

const createStyles = (theme: AppTheme) => ({
  nav: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    gap: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderSubtle,
    backgroundColor: theme.colors.background,
  },
  navActions: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexShrink: 1,
    gap: theme.spacing.md,
  },
  navLink: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
  },
  profile: {
    flexShrink: 1,
  },
  content: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.lg,
    gap: theme.spacing.lg,
    flexGrow: 1,
  },
  header: {
    gap: theme.spacing.md,
  },
  headerText: {
    gap: theme.spacing.xs,
  },
  headerButtons: {
    flexDirection: 'row' as const,
    gap: theme.spacing.sm,
  },
  headerBtn: {
    flex: 1,
  },
  error: {
    marginBottom: theme.spacing.sm,
  },
  center: {
    paddingVertical: theme.spacing['4xl'],
    alignItems: 'center' as const,
  },
  empty: {
    alignItems: 'center' as const,
    paddingVertical: theme.spacing['4xl'],
    gap: theme.spacing.md,
  },
  emptyHint: {
    textAlign: 'center' as const,
    marginBottom: theme.spacing.sm,
  },
  list: {
    gap: theme.spacing.md,
  },
});
