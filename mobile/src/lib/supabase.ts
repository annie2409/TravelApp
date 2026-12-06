import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Linking from 'expo-linking';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const ExpoSecureStoreAdapter = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};

/** Store / development-build callback — keep allowlisted in Supabase Auth. */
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

function isExpoGoRuntime(): boolean {
  return (
    Constants.appOwnership === 'expo' ||
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient
  );
}

/**
 * Auth redirect for magic-link + OAuth.
 *
 * Expo Go cannot open `wandersync://` (no intent filter). Always build an
 * `exp://…/--/login/callback` URI there via Linking.createURL. Store / native
 * builds keep `wandersync://login/callback`. Do not pass `native:` through
 * makeRedirectUri — that path was observed returning wandersync:// even while
 * running under Expo Go, which leaves Chrome Custom Tabs stuck after Google.
 */
export function getAuthRedirectUrl(): string {
  if (isExpoGoRuntime()) {
    return Linking.createURL('login/callback');
  }
  return nativeAuthRedirectUrl;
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
