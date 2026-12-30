import 'react-native-gesture-handler';
import '@/lib/crypto/webCryptoPolyfill';

import { useEffect, type ReactNode } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { getSharedPayloads } from 'expo-sharing';
import * as Linking from 'expo-linking';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useAuthStore } from '@/features/auth/authStore';
import { ReminderSync } from '@/features/reminders/ReminderSync';
import { ActiveTripRefresh } from '@/features/offline';
import {
  extractInviteCode,
  extractShareToken,
  readPendingDestination,
  clearPendingDestination,
} from '@/features/trips/pendingInvite';
import { useAppFonts } from '@/theme/fonts';
import {
  ThemeProvider,
  useTheme,
  useThemedStyles,
} from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync().catch(() => {
  // Splash may already be hidden in Expo Go / web.
});

function authCallbackParams(url: string): Record<string, string> {
  const params: Record<string, string> = {};
  try {
    const parsed = Linking.parse(url);
    for (const [key, value] of Object.entries(parsed.queryParams ?? {})) {
      if (typeof value === 'string') params[key] = value;
      else if (Array.isArray(value) && typeof value[0] === 'string') {
        params[key] = value[0];
      }
    }
  } catch {
    // ignore malformed URLs
  }
  if (url.includes('#')) {
    const hash = url.slice(url.indexOf('#') + 1);
    for (const [key, value] of new URLSearchParams(hash).entries()) {
      params[key] = value;
    }
  }
  return params;
}

function parseJoinCode(url: string): string | null {
  try {
    const parsed = Linking.parse(url);
    const path = parsed.path ?? '';
    if (path.includes('join/')) {
      return extractInviteCode(path.startsWith('/') ? path : `/${path}`);
    }
    if (url.includes('join/')) {
      return extractInviteCode(url);
    }
  } catch {
    // ignore malformed URLs
  }
  return null;
}

function parseShareToken(url: string): string | null {
  try {
    const parsed = Linking.parse(url);
    const path = parsed.path ?? '';
    if (path.includes('share/')) {
      return extractShareToken(path.startsWith('/') ? path : `/${path}`);
    }
    if (url.includes('share/')) {
      return extractShareToken(url);
    }
  } catch {
    // ignore malformed URLs
  }
  return null;
}

function AuthGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const segments = useSegments();
  const user = useAuthStore((s) => s.user);
  const isLoading = useAuthStore((s) => s.isLoading);
  const hydrate = useAuthStore((s) => s.hydrate);
  const finishAuthUrl = useAuthStore((s) => s.finishAuthUrl);
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    const handleUrl = (url: string | null) => {
      if (!url) return;

      // Auth callbacks are owned by `/login/callback` (and LoginScreen's
      // openAuthSessionAsync result). Do not exchange here — racing the route
      // burns the one-time code. Forward query/hash params so the route can
      // exchange even if getInitialURL was already consumed.
      if (url.includes('login/callback')) {
        router.replace({
          pathname: '/login/callback',
          params: authCallbackParams(url),
        });
        return;
      }

      const shareToken = parseShareToken(url);
      if (shareToken) {
        router.push(`/share/${encodeURIComponent(shareToken)}`);
        return;
      }

      const joinCode = parseJoinCode(url);
      if (joinCode) {
        router.push(`/join/${encodeURIComponent(joinCode)}`);
        return;
      }

      if (__DEV__ && url.includes('dev/datetime-preview')) {
        const params = authCallbackParams(url);
        router.replace({
          pathname: '/dev/datetime-preview',
          params,
        });
      }
    };

    void Linking.getInitialURL().then(handleUrl);
    const sub = Linking.addEventListener('url', ({ url }) => handleUrl(url));
    return () => sub.remove();
  }, [finishAuthUrl, router]);

  useEffect(() => {
    if (isLoading) return;
    const root = segments[0];
    const onLogin = root === 'login';
    const onJoin = root === 'join';
    const onShare = root === 'share';
    const onDevPreview = __DEV__ && root === 'dev';

    if (!user && !onLogin && !onJoin && !onShare && !onDevPreview) {
      router.replace('/login');
    } else if (user && onLogin) {
      void (async () => {
        const pending = await readPendingDestination();
        if (pending) {
          await clearPendingDestination();
          if (pending.kind === 'share') {
            router.replace(`/share/${encodeURIComponent(pending.token)}?requestJoin=1`);
            return;
          }
          router.replace(`/join/${encodeURIComponent(pending.code)}`);
          return;
        }
        router.replace(Platform.OS !== 'web' && getSharedPayloads().length ? '/places' : '/dashboard');
      })();
    }
  }, [isLoading, router, segments, user]);

  if (isLoading) {
    return (
      <View style={styles.boot}>
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  return <>{children}</>;
}

function ThemedRootShell() {
  const { colors, isDark } = useTheme();

  return (
    <GestureHandlerRootView
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <SafeAreaProvider>
        <AuthGate>
          <ActiveTripRefresh />
          <ReminderSync />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.background },
            }}
          />
        </AuthGate>
        <StatusBar style={isDark ? 'light' : 'dark'} />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useAppFonts();

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <ThemeProvider>
      <ThemedRootShell />
    </ThemeProvider>
  );
}

const createStyles = (theme: AppTheme) => ({
  boot: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    backgroundColor: theme.colors.background,
  },
});
