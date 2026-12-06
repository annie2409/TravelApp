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
 * Auth redirect for magic-link + OAuth.
 *
 * Always use `Linking.createURL` so Expo Go gets `exp://…/--/login/callback`
 * and store / native builds get `wandersync://login/callback`. Do not hardcode
 * the native scheme for Expo Go — prior detection via appOwnership /
 * executionEnvironment still returned wandersync:// on device (PR #46).
 */
export function getAuthRedirectUrl(): string {
  const redirectTo = Linking.createURL('login/callback');
  if (__DEV__) {
    console.log(
      '[auth] getAuthRedirectUrl=',
      redirectTo,
      'appOwnership=',
      Constants.appOwnership,
      'executionEnvironment=',
      Constants.executionEnvironment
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
