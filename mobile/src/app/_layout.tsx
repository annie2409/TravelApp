import 'react-native-gesture-handler';

import { useEffect, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as Linking from 'expo-linking';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useAuthStore } from '@/features/auth/authStore';
import { ActiveTripRefresh } from '@/features/offline';
import { extractInviteCode } from '@/features/trips/pendingInvite';
import { useAppFonts } from '@/theme/fonts';
import { theme } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync().catch(() => {
  // Splash may already be hidden in Expo Go / web.
});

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

function AuthGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const segments = useSegments();
  const user = useAuthStore((s) => s.user);
  const isLoading = useAuthStore((s) => s.isLoading);
  const hydrate = useAuthStore((s) => s.hydrate);
  const finishAuthUrl = useAuthStore((s) => s.finishAuthUrl);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    const handleUrl = (url: string | null) => {
      if (!url) return;

      if (url.includes('login/callback')) {
        void finishAuthUrl(url).catch(() => undefined);
        return;
      }

      const joinCode = parseJoinCode(url);
      if (joinCode) {
        router.push(`/join/${encodeURIComponent(joinCode)}`);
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

    if (!user && !onLogin && !onJoin) {
      router.replace('/login');
    } else if (user && onLogin) {
      router.replace('/dashboard');
    }
  }, [isLoading, router, segments, user]);

  if (isLoading) {
    return (
      <View style={styles.boot}>
        <ActivityIndicator color={theme.colors.accent} size="large" />
      </View>
    );
  }

  return <>{children}</>;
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
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthGate>
          <ActiveTripRefresh />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: theme.colors.background },
            }}
          />
        </AuthGate>
        <StatusBar style="dark" />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  boot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.background,
  },
});
