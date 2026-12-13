import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Linking from 'expo-linking';

import { Text } from '@/components/ui/Text';
import { useAuthStore } from '@/features/auth/authStore';
import {
  clearPendingDestination,
  readPendingDestination,
} from '@/features/trips/pendingInvite';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

/**
 * Deep-link landing for `wandersync://login/callback` and Expo Go
 * `exp://…/--/login/callback`. Exchanges the OAuth/magic-link payload (or
 * adopts a session already created by `openAuthSessionAsync`) and leaves the
 * auth stack so Expo Router never shows Unmatched Route.
 */
export default function LoginCallbackScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<Record<string, string | string[]>>();
  const finishAuthUrl = useAuthStore((s) => s.finishAuthUrl);
  const user = useAuthStore((s) => s.user);
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [error, setError] = useState('');
  const started = useRef(false);

  useEffect(() => {
    if (user) {
      void (async () => {
        const pending = await readPendingDestination();
        if (pending) {
          await clearPendingDestination();
          if (pending.kind === 'share') {
            router.replace(
              `/share/${encodeURIComponent(pending.token)}?requestJoin=1`
            );
            return;
          }
          router.replace(`/join/${encodeURIComponent(pending.code)}`);
          return;
        }
        router.replace('/dashboard');
      })();
    }
  }, [router, user]);

  useEffect(() => {
    if (started.current || user) return;
    started.current = true;

    void (async () => {
      try {
        const url = await resolveCallbackUrl(params);
        await finishAuthUrl(url);
        const pending = await readPendingDestination();
        if (pending) {
          await clearPendingDestination();
          if (pending.kind === 'share') {
            router.replace(
              `/share/${encodeURIComponent(pending.token)}?requestJoin=1`
            );
            return;
          }
          router.replace(`/join/${encodeURIComponent(pending.code)}`);
          return;
        }
        router.replace('/dashboard');
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Could not finish sign-in. Please try again.'
        );
        router.replace('/login');
      }
    })();
  }, [finishAuthUrl, params, router, user]);

  return (
    <View style={styles.root} accessibilityLabel="Finishing sign-in">
      <ActivityIndicator color={colors.accent} size="large" />
      {error ? (
        <Text variant="caption" color={colors.status.danger.fg} style={styles.error}>
          {error}
        </Text>
      ) : (
        <Text variant="caption" color={colors.textMuted} style={styles.hint}>
          Finishing sign-in…
        </Text>
      )}
    </View>
  );
}

function paramsToQuery(params: Record<string, string | string[]>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === 'string') query.set(key, value);
    else if (Array.isArray(value) && typeof value[0] === 'string') {
      query.set(key, value[0]);
    }
  }
  return query.toString();
}

async function resolveCallbackUrl(
  params: Record<string, string | string[]>
): Promise<string> {
  const qs = paramsToQuery(params);
  if (qs.includes('code=') || qs.includes('access_token=')) {
    return `wandersync://login/callback?${qs}`;
  }

  const initial = await Linking.getInitialURL();
  if (initial && initial.includes('login/callback')) {
    return initial;
  }

  return qs
    ? `wandersync://login/callback?${qs}`
    : 'wandersync://login/callback';
}

const createStyles = (theme: AppTheme) => ({
  root: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing.md,
    backgroundColor: theme.colors.background,
    paddingHorizontal: theme.spacing.xl,
  },
  hint: {
    textAlign: 'center' as const,
  },
  error: {
    textAlign: 'center' as const,
  },
});
