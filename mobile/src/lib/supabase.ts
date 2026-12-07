import '@/lib/crypto/webCryptoPolyfill';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import * as Application from 'expo-application';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import {
  nativeAuthRedirectUrl,
  resolveAuthRedirectUrl,
  type AuthRedirectEnv,
} from '@/lib/auth/authRedirect';

export { nativeAuthRedirectUrl } from '@/lib/auth/authRedirect';

const ExpoSecureStoreAdapter = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};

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

function authRedirectEnvFromConstants(): AuthRedirectEnv {
  return {
    appOwnership: Constants.appOwnership,
    executionEnvironment: Constants.executionEnvironment,
    expoGoConfig: Constants.expoGoConfig,
    linkingUri: Constants.linkingUri,
    experienceUrl: Constants.experienceUrl,
    hostUri: Constants.expoConfig?.hostUri,
    applicationId: Application.applicationId,
  };
}

/**
 * Auth redirect for magic-link + OAuth.
 * Expo Go → `exp://<metro>/--/login/callback`; native → `wandersync://login/callback`.
 */
export function getAuthRedirectUrl(): string {
  const env = authRedirectEnvFromConstants();
  const redirectTo = resolveAuthRedirectUrl(env);
  if (__DEV__) {
    console.log(
      '[auth] getAuthRedirectUrl=',
      redirectTo,
      'appOwnership=',
      env.appOwnership,
      'executionEnvironment=',
      env.executionEnvironment,
      'hasExpoGoConfig=',
      env.expoGoConfig != null,
      'applicationId=',
      env.applicationId,
      'linkingUri=',
      env.linkingUri,
      'hostUri=',
      env.hostUri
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
