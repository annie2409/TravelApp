import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';

import { KeyboardAwareScrollView } from '@/components/keyboard';
import { Screen } from '@/components/Screen';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useAuthStore } from '@/features/auth/authStore';
import { TransportIcon } from '@/features/itinerary/TransportIcon';
import { formatMinutes, stayMinutes } from '@/lib/dayOverview';
import { resolveTransportMode, transferMinutes } from '@/lib/dayRoutePlanner';
import { legMinutes, scheduledGap } from '@/lib/legMinutes';
import { useCopyItinerary } from './useCopyItinerary';
import { formatTripDates } from '@/features/trips/formatTripDates';
import { isFallbackShareToken } from './inviteLink';
import { stashPendingDestination } from '@/features/trips/pendingInvite';
import { getApiErrorMessage } from '@/lib/api/result';
import { tripsApi } from '@/lib/api/trips';
import type { SharedTripItem, SharedTripPreview } from '@/types/trip';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

type SharedTripScreenProps = {
  token: string;
  autoOpenRequest?: boolean;
};

function SharedLeg({ from, to }: { from: SharedTripItem; to: SharedTripItem }) {
  const { colors, spacing } = useTheme();
  const mode = resolveTransportMode(from.transportMode);
  const entered = transferMinutes(from, to);
  const label = (entered != null && from.travelKind) || mode;
  const minutes = legMinutes(from, to, mode);
  const gap = minutes == null ? scheduledGap(from, to) : null;
  const duration = entered != null ? `${entered} min` : minutes != null ? `≈ ${minutes} min` :
    gap != null && gap > 0 ? `${gap} min gap` : 'Time unavailable';
  return (
    <View style={{
      marginLeft: spacing.lg, paddingLeft: spacing.md, gap: spacing.sm, minHeight: 36,
      flexDirection: 'row', alignItems: 'center', borderLeftWidth: 2, borderColor: colors.border,
    }}>
      <TransportIcon mode={label} color={colors.accentText} />
      <Text variant="bodySmall" color={colors.textSecondary} style={{ flexShrink: 1 }}>
        <Text variant="button" color={colors.accentText}>{label}</Text> · {duration}
      </Text>
    </View>
  );
}

export function SharedTripScreen({
  token,
  autoOpenRequest = false,
}: SharedTripScreenProps) {
  const router = useRouter();
  const { copying, confirmCopy } = useCopyItinerary();
  const user = useAuthStore((s) => s.user);
  const isAuthLoading = useAuthStore((s) => s.isLoading);
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [sharedTrip, setSharedTrip] = useState<SharedTripPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showRequestForm, setShowRequestForm] = useState(autoOpenRequest);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [requestError, setRequestError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await tripsApi.getShared(token);
      setSharedTrip(res.data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid or expired share link'));
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (isAuthLoading) return;
    void load();
  }, [isAuthLoading, load, user?.id]);

  useEffect(() => {
    if (autoOpenRequest) setShowRequestForm(true);
  }, [autoOpenRequest]);

  const groupedDays = useMemo(() => {
    if (!sharedTrip) return [];
    const map = new Map<number, SharedTripItem[]>();
    for (const item of sharedTrip.itineraryItems) {
      const idx = Math.max(0, item.dayIndex);
      const list = map.get(idx) ?? [];
      list.push(item);
      map.set(idx, list);
    }
    for (const day of map.values()) {
      day.sort((a, b) => a.order - b.order || (a.startTime || '99:99').localeCompare(b.startTime || '99:99'));
    }
    return [...map.entries()].sort(([a], [b]) => a - b);
  }, [sharedTrip]);

  const handleSignInToJoin = async () => {
    await stashPendingDestination({
      kind: 'share',
      token,
      tripName: sharedTrip?.name ?? null,
    });
    router.push('/login');
  };

  const handleSendJoinRequest = async () => {
    if (!user) {
      await handleSignInToJoin();
      return;
    }
    setSubmitting(true);
    setRequestError('');
    try {
      const res = await tripsApi.requestToJoin(token, note);
      if (res.data.status === 'ALREADY_MEMBER') {
        router.replace(`/trip/${res.data.tripId}`);
        return;
      }
      setSharedTrip((prev) =>
        prev ? { ...prev, requestStatus: 'PENDING' } : prev
      );
      setShowRequestForm(false);
    } catch (err) {
      setRequestError(
        getApiErrorMessage(err, 'Could not submit join request.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || isAuthLoading) {
    return (
      <Screen>
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} size="large" />
          <Text variant="caption" color={colors.textSecondary}>
            Loading shared trip…
          </Text>
        </View>
      </Screen>
    );
  }

  if (error || !sharedTrip) {
    return (
      <Screen>
        <View style={styles.center}>
          <Card style={styles.errorCard}>
            <Text variant="subheading">Shared trip unavailable</Text>
            <Text variant="caption" color={colors.textMuted}>
              {error || 'This share link may have expired or is invalid.'}
            </Text>
            <Button
              label={user ? 'Go to Dashboard' : 'Go to Sign In'}
              onPress={() => router.replace(user ? '/dashboard' : '/login')}
            />
          </Card>
        </View>
      </Screen>
    );
  }

  const dates = formatTripDates(sharedTrip.startDate, sharedTrip.endDate);
  const isPending = sharedTrip.requestStatus === 'PENDING';

  return (
    <Screen inset={false}>
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.replace(user ? '/dashboard' : '/login')}
          hitSlop={8}
        >
          <Text variant="caption" color={colors.accentText}>
            ← {user ? 'Trips' : 'Sign in'}
          </Text>
        </Pressable>
        <Badge label="Read-only preview" tone="sage" />
      </View>

      <KeyboardAwareScrollView contentContainerStyle={styles.content}>
        <Card style={styles.heroCard}>
          <Text variant="heading">{sharedTrip.name}</Text>
          {sharedTrip.destination ? (
            <Text variant="body" color={colors.textSecondary}>
              {sharedTrip.destination}
            </Text>
          ) : null}
          {dates ? (
            <Text variant="caption" color={colors.textMuted}>
              {dates}
            </Text>
          ) : null}
          <Text variant="caption" color={colors.textMuted}>
            Organized by {sharedTrip.ownerName} · {sharedTrip.memberCount}{' '}
            {sharedTrip.memberCount === 1 ? 'collaborator' : 'collaborators'}
          </Text>
          {sharedTrip.description ? (
            <Text variant="caption" color={colors.textSecondary}>
              {sharedTrip.description}
            </Text>
          ) : null}
          {user && !sharedTrip.isSnapshotFallback && !isFallbackShareToken(token) && (
            <Button label="Copy itinerary" variant="secondary" loading={copying}
              onPress={() => confirmCopy(sharedTrip, token)} />
          )}
        </Card>

        {sharedTrip.isMember ? (
          <Card style={styles.ctaCard}>
            <Text variant="body" color={colors.status.success.fg}>
              You already have edit access to this trip.
            </Text>
            <Button
              label="Open Full Trip"
              onPress={() => router.replace(`/trip/${sharedTrip.id}`)}
            />
          </Card>
        ) : isPending ? (
          <View style={styles.pendingBanner}>
            <Text variant="body" color={colors.status.success.fg}>
              Join request sent — waiting for trip member approval
            </Text>
            <Text variant="caption" color={colors.status.success.fg}>
              Once approved, this trip will appear in Your Trips with full edit access.
            </Text>
          </View>
        ) : !user ? (
          <Card style={styles.ctaCard}>
            <Text variant="subheading">Want to help plan this trip?</Text>
            <Text variant="caption" color={colors.textSecondary}>
              Create a free account or sign in to request edit access from the trip organizers.
            </Text>
            <Button
              label="Sign Up or Log In to Request Access"
              onPress={() => {
                void handleSignInToJoin();
              }}
            />
          </Card>
        ) : showRequestForm ? (
          <Card style={styles.ctaCard}>
            <Text variant="subheading">Request Edit Access</Text>
            <Text variant="caption" color={colors.textSecondary}>
              Signed in as {user.name}. Add an optional note for the organizers.
            </Text>
            <TextField
              label="Note (optional)"
              placeholder="e.g., Excited to add food spots!"
              value={note}
              onChangeText={setNote}
              multiline
              autoFocus
            />
            {requestError ? (
              <Text variant="caption" color={colors.status.danger.fg}>
                {requestError}
              </Text>
            ) : null}
            <View style={styles.formActions}>
              <Button
                label="Cancel"
                variant="ghost"
                disabled={submitting}
                onPress={() => setShowRequestForm(false)}
              />
              <Button
                label="Send Join Request"
                loading={submitting}
                disabled={submitting}
                onPress={() => {
                  void handleSendJoinRequest();
                }}
              />
            </View>
          </Card>
        ) : (
          <Card style={styles.ctaCard}>
            <Text variant="body" color={colors.textPrimary}>
              Want to add stops, vote, and chat?
            </Text>
            <Button
              label="Request to Join"
              onPress={() => setShowRequestForm(true)}
            />
          </Card>
        )}

        <View style={styles.timelineSection}>
          <Text variant="subheading">
            Itinerary ({sharedTrip.itineraryItems.length})
          </Text>
          {groupedDays.length === 0 ? (
            <Card>
              <Text variant="caption" color={colors.textMuted}>
                No scheduled stops yet.
              </Text>
            </Card>
          ) : (
            groupedDays.map(([dayIndex, dayItems]) => (
              <View key={dayIndex} style={styles.dayGroup}>
                <Badge label={`Day ${dayIndex + 1}`} tone="sage" />
                {dayItems.map((item, index) => {
                  const stay = stayMinutes(item);
                  const next = dayItems[index + 1];
                  return (
                    <Fragment key={item.id}>
                      <Card style={styles.stopCard}>
                        <View style={styles.stopHeader}>
                          <Text variant="body" color={colors.textPrimary} style={styles.stopTitle}>
                            {item.title}
                          </Text>
                          {item.category ? (
                            <Badge label={item.category} tone="neutral" />
                          ) : null}
                        </View>
                        {item.startTime || item.endTime ? (
                          <Text variant="caption" color={colors.textSecondary}>
                            {item.startTime || 'Flexible'}
                            {item.endTime ? ` – ${item.endTime}` : ''}
                            {stay != null && ` · Stay ${formatMinutes(stay)}`}
                          </Text>
                        ) : null}
                        {item.location ? (
                          <Text variant="caption" color={colors.textMuted}>
                            {item.location}
                          </Text>
                        ) : null}
                        {item.notes ? (
                          <Text variant="caption" color={colors.textSecondary}>
                            {item.notes}
                          </Text>
                        ) : null}
                      </Card>
                      {next && <SharedLeg from={item} to={next} />}
                    </Fragment>
                  );
                })}
              </View>
            ))
          )}
        </View>
      </KeyboardAwareScrollView>
    </Screen>
  );
}

const createStyles = (theme: AppTheme) => ({
  center: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing.md,
  },
  errorCard: {
    width: '100%' as const,
    maxWidth: 360,
    alignItems: 'center' as const,
    gap: theme.spacing.md,
  },
  topBar: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderSubtle,
    backgroundColor: theme.colors.background,
  },
  content: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.xl,
    gap: theme.spacing.lg,
  },
  heroCard: {
    padding: theme.spacing.lg,
    gap: theme.spacing.xs,
  },
  ctaCard: {
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
  },
  pendingBanner: {
    backgroundColor: theme.colors.status.success.bg,
    borderColor: theme.colors.status.success.border,
    borderWidth: 1,
    borderRadius: theme.radii.lg,
    padding: theme.spacing.lg,
    gap: theme.spacing.xs,
  },
  formActions: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    justifyContent: 'flex-end' as const,
    gap: theme.spacing.sm,
  },
  timelineSection: {
    gap: theme.spacing.md,
  },
  dayGroup: {
    gap: theme.spacing.sm,
  },
  stopCard: {
    padding: theme.spacing.lg,
    gap: theme.spacing.xs,
  },
  stopHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing.sm,
  },
  stopTitle: {
    flex: 1,
    fontWeight: '600' as const,
  },
});
