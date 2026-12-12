import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Screen } from '@/components/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { useAuthStore } from '@/features/auth/authStore';
import {
  clearPendingInvite,
  stashPendingInvite,
} from '@/features/trips/pendingInvite';
import { getApiErrorMessage } from '@/lib/api/result';
import { tripsApi } from '@/lib/api/trips';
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
  const [status, setStatus] = useState<'loading' | 'joining' | 'error'>(
    'loading'
  );
  const [error, setError] = useState('');

  useEffect(() => {
    if (isLoading) return;

    if (!user) {
      void stashPendingInvite(code).then(() => {
        router.replace('/login');
      });
      return;
    }

    let cancelled = false;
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
  }, [code, isLoading, router, user]);

  return (
    <Screen>
      <View style={styles.center}>
        <Card style={styles.card}>
          {status === 'error' ? (
            <>
              <Text variant="subheading">Couldn&apos;t join</Text>
              <Text variant="caption" color={colors.textMuted}>
                {error}
              </Text>
              <Button
                label="Go to Dashboard"
                onPress={() => router.replace('/dashboard')}
              />
            </>
          ) : (
            <>
              <ActivityIndicator color={colors.accent} size="large" />
              <Text variant="caption" color={colors.textSecondary}>
                {status === 'joining' ? 'Joining trip…' : 'Loading…'}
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
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  card: {
    width: '100%' as const,
    maxWidth: 360,
    alignItems: 'center' as const,
    gap: theme.spacing.lg,
  },
});
