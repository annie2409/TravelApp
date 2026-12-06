import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { makeRedirectUri } from 'expo-auth-session';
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

/**
 * Auth redirect for magic-link + OAuth.
 * Expo Go cannot claim `wandersync://` — use `makeRedirectUri` so Custom Tabs
 * return to `exp://…/--/login/callback`. Standalone / dev builds keep
 * `wandersync://login/callback`. Both must be allowlisted in Supabase Auth.
 */
export function getAuthRedirectUrl(): string {
  return makeRedirectUri({
    scheme: 'wandersync',
    path: 'login/callback',
    native: nativeAuthRedirectUrl,
  });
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
