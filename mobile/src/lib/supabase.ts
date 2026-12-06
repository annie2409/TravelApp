import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const ExpoSecureStoreAdapter = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};

/**
 * Canonical store / native-build callback (allowlist in Supabase Auth).
 * Prefer `getAuthRedirectUrl()` at runtime — Expo Go cannot open this scheme.
 */
export const nativeAuthRedirectUrl = 'wandersync://login/callback';

let client: SupabaseClient | undefined;

function publicConfig() {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error('Supabase is not configured. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY.');
  }
  return { url, key };
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.EXPO_PUBLIC_SUPABASE_URL &&
      process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  );
}

/**
 * Expo Go under SDK 58 has been observed reporting
 * `executionEnvironment: "bare"` and `appOwnership: null`. In that state
 * `Linking.createURL` emits `wandersync://…`, which Expo Go cannot open, so
 * Chrome Custom Tabs never return after Google. Detect Expo Go via signals that
 * still work and build an `exp://` / `exps://` callback manually.
 */
function expoGoAuthRedirectUrl(): string | null {
  const linkingUri = Constants.linkingUri ?? '';
  const experienceUrl = Constants.experienceUrl ?? '';
  const inExpoGo = Boolean(
    Constants.expoGoConfig ||
      Constants.expoVersion ||
      linkingUri.startsWith('exp://') ||
      linkingUri.startsWith('exps://') ||
      experienceUrl.startsWith('exp://') ||
      experienceUrl.startsWith('exps://')
  );
  if (!inExpoGo) return null;

  const fromLinking = linkingUri.match(/^(exp[s]?):\/\/([^/?#]+)/);
  const fromExperience = experienceUrl.match(/^(exp[s]?):\/\/([^/?#]+)/);
  const scheme = fromLinking?.[1] ?? fromExperience?.[1] ?? 'exp';
  const host =
    fromLinking?.[2] ??
    fromExperience?.[2] ??
    Constants.expoConfig?.hostUri ??
    '127.0.0.1:8081';

  return `${scheme}://${host.replace(/^\/+|\/+$/g, '')}/--/login/callback`;
}

/**
 * Auth redirect for magic-link + OAuth.
 * Expo Go → `exp://<metro>/--/login/callback`; native → scheme from Linking /
 * `wandersync://login/callback`.
 */
export function getAuthRedirectUrl(): string {
  const expoGo = expoGoAuthRedirectUrl();
  const redirectTo = expoGo ?? Linking.createURL('login/callback');
  if (__DEV__) {
    console.log(
      '[auth] getAuthRedirectUrl=',
      redirectTo,
      'appOwnership=',
      Constants.appOwnership,
      'executionEnvironment=',
      Constants.executionEnvironment,
      'expoVersion=',
      Constants.expoVersion,
      'linkingUri=',
      Constants.linkingUri,
      'hostUri=',
      Constants.expoConfig?.hostUri
    );
  }
  return redirectTo;
}

export function getSupabase(): SupabaseClient {
  if (client) return client;
  const { url, key } = publicConfig();
  client = createClient(url, key, {
    auth: {
      flowType: 'pkce',
      detectSessionInUrl: false,
      autoRefreshToken: true,
      persistSession: true,
      storage: Platform.OS === 'web' ? undefined : ExpoSecureStoreAdapter,
    },
  });
  return client;
}
