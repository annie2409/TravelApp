import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Screen } from '@/components/Screen';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { useAuthStore } from '@/features/auth/authStore';
import { formatTripDates } from '@/features/trips/formatTripDates';
import {
  clearPendingInvite,
  stashPendingInvite,
} from '@/features/trips/pendingInvite';
import { getApiErrorMessage } from '@/lib/api/result';
import { tripsApi } from '@/lib/api/trips';
import type { TripInvitePreview } from '@/types/trip';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

type JoinScreenProps = {
  code: string;
};

export function JoinScreen({ code }: JoinScreenProps) {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const isLoading = useAuthStore((s) => s.isLoading);
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [preview, setPreview] = useState<TripInvitePreview | null>(null);
  const [status, setStatus] = useState<
    'loading' | 'prompt-auth' | 'joining' | 'error'
  >('loading');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isLoading) return;
    let cancelled = false;

    if (user) {
      setStatus('joining');
      void (async () => {
        try {
          const res = await tripsApi.join(code);
          await clearPendingInvite();
          if (!cancelled) {
            router.replace(`/trip/${res.data.tripId}`);
          }
        } catch (err) {
          if (!cancelled) {
            setStatus('error');
            setError(
              getApiErrorMessage(err, 'Invalid or expired invite link')
            );
          }
        }
      })();
      return () => {
        cancelled = true;
      };
    }

    // Logged out: load safe collaborator invite card without exposing raw code
    void (async () => {
      try {
        const res = await tripsApi.previewInvite(code);
        if (cancelled) return;
        setPreview(res.data);
        setStatus('prompt-auth');
      } catch (err) {
        if (cancelled) return;
        const msg = getApiErrorMessage(err, '');
        if (/invalid invite code/i.test(msg)) {
          setStatus('error');
          setError('Invalid or expired invite link');
        } else {
          setStatus('prompt-auth');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [code, isLoading, router, user]);

  const handleProceedToAuth = async () => {
    await stashPendingInvite(code, preview?.name ?? null);
    router.push('/login');
  };

  const dates = preview
    ? formatTripDates(preview.startDate, preview.endDate)
    : '';

  return (
    <Screen scroll>
      <View style={styles.center}>
        <Card style={styles.card}>
          {status === 'error' ? (
            <>
              <Text variant="subheading">Couldn&apos;t join trip</Text>
              <Text variant="caption" color={colors.textMuted} style={styles.centerText}>
                {error}
              </Text>
              <Button
                label={user ? 'Go to Dashboard' : 'Go to Sign In'}
                onPress={() => router.replace(user ? '/dashboard' : '/login')}
              />
            </>
          ) : status === 'prompt-auth' ? (
            <>
              <Badge label="Collaborator Invite · Edit Access" tone="warm" />
              <Text variant="subheading" style={styles.centerText}>
                {preview?.name
                  ? `Join “${preview.name}”`
                  : "You're invited to collaborate on a trip"}
              </Text>
              {preview?.destination ? (
                <Text variant="body" color={colors.textSecondary} style={styles.centerText}>
                  {preview.destination}
                </Text>
              ) : null}
              {dates ? (
                <Text variant="caption" color={colors.textMuted} style={styles.centerText}>
                  {dates}
                </Text>
              ) : null}
              {preview?.ownerName ? (
                <Text variant="caption" color={colors.textMuted} style={styles.centerText}>
                  Invited by {preview.ownerName}
                </Text>
              ) : null}
              <Text variant="caption" color={colors.textSecondary} style={styles.centerText}>
                Create a free account or sign in to join with full edit access to the itinerary,
                voting, and group chat.
              </Text>
              <Button
                label="Create Account or Sign In"
                onPress={() => {
                  void handleProceedToAuth();
                }}
              />
            </>
          ) : (
            <>
              <ActivityIndicator color={colors.accent} size="large" />
              <Text variant="caption" color={colors.textSecondary}>
                {status === 'joining'
                  ? 'Adding you as a collaborator…'
                  : 'Loading invitation…'}
              </Text>
            </>
          )}
        </Card>
      </View>
    </Screen>
  );
}

const createStyles = (theme: AppTheme) => ({
  center: {
    flexGrow: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  card: {
    padding: theme.spacing.lg,
    width: '100%' as const,
    maxWidth: 380,
    alignItems: 'center' as const,
    gap: theme.spacing.md,
  },
  centerText: {
    textAlign: 'center' as const,
  },
});
