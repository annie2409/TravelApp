import * as Linking from 'expo-linking';

import { getAuthRedirectUrl, getSupabase } from '@/lib/supabase';
import type { User } from '@/types/user';

async function result<T>(
  query: PromiseLike<{
    data: T | null;
    error: { message: string; code?: string } | null;
  }>
): Promise<T> {
  const { data, error } = await query;
  if (error) {
    if (error.code === '42501') {
      throw new Error('You do not have permission to do that.');
    }
    throw new Error(error.message);
  }
  return data as T;
}

export async function fetchProfile(): Promise<User> {
  const data = await result<unknown>(getSupabase().rpc('my_profile'));
  if (!Array.isArray(data) || !data[0]) {
    throw new Error('Unable to load your account. Please sign in again.');
  }
  const profile = data[0] as Partial<User>;
  if (
    typeof profile.id !== 'string' ||
    typeof profile.email !== 'string' ||
    typeof profile.name !== 'string'
  ) {
    throw new Error('Invalid account profile.');
  }
  return {
    id: profile.id,
    email: profile.email,
    name: profile.name,
    avatar: profile.avatar ?? null,
  };
}

export async function readSession() {
  const { data, error } = await getSupabase().auth.getSession();
  if (error) throw error;
  if (!data.session) throw new Error('Please sign in again.');
  return {
    user: await fetchProfile(),
    token: data.session.access_token,
  };
}

export async function requestMagicLink(email: string) {
  const { error } = await getSupabase().auth.signInWithOtp({
    email,
    options: { emailRedirectTo: getAuthRedirectUrl() },
  });
  if (error) throw error;
}

function queryFromUrl(url: string): Record<string, string> {
  const linked = Linking.parse(url);
  const fromQuery = Object.fromEntries(
    Object.entries(linked.queryParams ?? {}).flatMap(([key, value]) => {
      if (typeof value === 'string') return [[key, value] as const];
      if (Array.isArray(value) && typeof value[0] === 'string') {
        return [[key, value[0]] as const];
      }
      return [];
    })
  );
  const hash = url.includes('#') ? url.slice(url.indexOf('#') + 1) : '';
  const fromHash = Object.fromEntries(new URLSearchParams(hash).entries());
  return { ...fromHash, ...fromQuery };
}

export async function completeAuthCallback(url: string) {
  const params = queryFromUrl(url);
  if (__DEV__) {
    const host = (() => {
      try {
        return url.split('?')[0]?.split('#')[0] ?? url;
      } catch {
        return '(unparsed)';
      }
    })();
    console.log('[auth] completeAuthCallback host=', host, {
      hasCode: Boolean(params.code),
      hasAccessToken: Boolean(params.access_token),
      hasRefreshToken: Boolean(params.refresh_token),
      error: params.error ?? null,
      errorCode: params.error_code ?? null,
      errorDescription: params.error_description ?? null,
    });
  }

  if (
    params.error === 'access_denied' ||
    params.error_code === 'access_denied'
  ) {
    throw new Error(
      'Sign-in was declined. Please try again or use an email magic link.'
    );
  }

  const invalidLink =
    'Please sign in again. This sign-in link is invalid or expired.';
  if (params.error || params.error_description || params.error_code) {
    throw new Error(invalidLink);
  }

  const code = params.code;
  const accessToken = params.access_token;
  const refreshToken = params.refresh_token;

  let signIn;
  if (code) {
    signIn = getSupabase().auth.exchangeCodeForSession(code);
  } else if (accessToken && refreshToken) {
    signIn = getSupabase().auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
  } else {
    throw new Error(invalidLink);
  }

  const { data, error } = await signIn;
  if (__DEV__ && error) {
    console.log('[auth] exchange/setSession error=', error.message);
  }
  if (error || !data.session) throw new Error(invalidLink);
  return {
    user: await fetchProfile(),
    token: data.session.access_token,
  };
}

/**
 * Starts Google sign-in through the **same Supabase Google provider** as web
 * (`Authentication → Providers → Google`). Returns Supabase’s hosted OAuth URL;
 * the native layer opens it in an auth session — no separate Google client SDK.
 */
export async function startGoogleOAuth(): Promise<{
  url: string;
  redirectTo: string;
}> {
  const redirectTo = getAuthRedirectUrl();
  if (__DEV__) {
    console.log('[auth] Google OAuth redirectTo=', redirectTo);
  }
  const { data, error } = await getSupabase().auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      skipBrowserRedirect: true,
    },
  });
  if (error || !data.url) {
    throw new Error(
      'Unable to start Google sign-in. Please try again or use an email magic link.'
    );
  }
  if (__DEV__) {
    console.log('[auth] Google OAuth authorize url', (() => {
      try {
        const u = new URL(data.url);
        return {
          redirect_to: u.searchParams.get('redirect_to'),
          code_challenge_method: u.searchParams.get('code_challenge_method'),
          has_code_challenge: Boolean(u.searchParams.get('code_challenge')),
        };
      } catch {
        return { redirect_to: '(unparsed)', code_challenge_method: null, has_code_challenge: false };
      }
    })());
  }
  return { url: data.url, redirectTo };
}

export async function signOut() {
  const { error } = await getSupabase().auth.signOut();
  if (error) throw error;
}
