/** @jest-environment node */

import { createHash, webcrypto } from 'node:crypto';

const appOrigin = 'https://staging.wandersync.test';
const apiOrigin = 'https://fixture.supabase.test';
const callback = appOrigin + '/login/verify';
const profile = { id: 'app-profile-42', email: 'traveler@example.test', name: 'Traveler', avatar: null };
const authUser = { id: 'cc08f769-6f80-4f6c-98c8-b10c0a44d5e2', email: profile.email };
const expiresIn = 3600;
const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const accessToken = [
  encode({ alg: 'HS256', typ: 'JWT' }),
  encode({ sub: authUser.id, exp: Math.floor(Date.now() / 1000) + expiresIn }),
  Buffer.from('fixture-signature').toString('base64url'),
].join('.');
const session = { access_token: accessToken, refresh_token: 'fixture-refresh', token_type: 'bearer', expires_in: expiresIn, user: authUser };

class TestLocation extends URL {
  assign(url: string) { this.href = url; }
}

const location = new TestLocation(appOrigin);
const entries = new Map<string, string>();
const storage = {
  getItem: (key: string) => entries.get(key) ?? null,
  setItem: (key: string, value: string) => entries.set(key, value),
  removeItem: (key: string) => entries.delete(key),
};

// The Node environment supplies fetch/Response and WebCrypto. Only navigation and
// persistent browser storage are simulated so the SDK can redirect and reload.
beforeAll(() => {
  Object.defineProperties(globalThis, {
    localStorage: { configurable: true, value: storage },
    crypto: { configurable: true, value: webcrypto },
    BroadcastChannel: { configurable: true, value: undefined },
    window: { configurable: true, value: Object.assign(new EventTarget(), {
      location, localStorage: storage,
      history: { replaceState: (_state: unknown, _title: string, url: string) => location.assign(new URL(url, location).href) },
    }) },
    document: { configurable: true, value: { visibilityState: 'hidden' } },
  });
});

beforeEach(() => {
  entries.clear();
  location.assign(appOrigin + '/login');
  process.env.NEXT_PUBLIC_BACKEND = 'supabase';
  process.env.NEXT_PUBLIC_SUPABASE_URL = apiOrigin;
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'fixture-publishable-key';
  jest.resetModules();
});

afterEach(() => { jest.restoreAllMocks(); });

it('exchanges the Google callback with its original PKCE verifier and loads the existing profile', async () => {
  const requests: string[] = [];
  let expectedChallenge: string | null = null;
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    expect(url.origin).toBe(apiOrigin);
    requests.push(request.method + ' ' + url.pathname);
    if (url.pathname === '/auth/v1/token') {
      expect(url.searchParams.get('grant_type')).toBe('pkce');
      const body = await request.json();
      expect(body.auth_code).toBe('one-use-code');
      expect(createHash('sha256').update(body.code_verifier).digest('base64url')).toBe(expectedChallenge);
      return Response.json(session);
    }
    expect(url.pathname).toBe('/rest/v1/rpc/my_profile');
    expect(request.headers.get('Authorization')).toBe('Bearer ' + session.access_token);
    return Response.json([profile]);
  });

  const { startSupabaseOAuth } = await import('@/lib/supabaseApi');
  await startSupabaseOAuth();
  expect(location.origin + location.pathname).toBe(apiOrigin + '/auth/v1/authorize');
  expect(location.searchParams.get('provider')).toBe('google');
  expect(location.searchParams.get('redirect_to')).toBe(callback);
  expect(location.searchParams.get('code_challenge_method')?.toLowerCase()).toBe('s256');
  expectedChallenge = location.searchParams.get('code_challenge');
  expect(expectedChallenge).toMatch(/^[A-Za-z0-9_-]{43}$/);

  // The provider granted access. The new page has no JS singleton from the login page.
  location.assign(callback + '?code=one-use-code');
  jest.resetModules();
  const { completeSupabaseSignIn } = await import('@/lib/supabaseApi');
  const result = await completeSupabaseSignIn();
  expect(result.data).toEqual({ user: profile, token: session.access_token });
  expect(requests).toEqual(['POST /auth/v1/token', 'POST /rest/v1/rpc/my_profile']);
});

it('accepts an email magic link in a fresh browser without an OAuth verifier', async () => {
  const requests: string[] = [];
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    expect(url.origin).toBe(apiOrigin);
    requests.push(request.method + ' ' + url.pathname);
    if (url.pathname === '/auth/v1/otp') {
      expect(url.searchParams.get('redirect_to')).toBe(callback);
      const body = await request.json();
      expect(body.email).toBe(profile.email);
      expect(body.code_challenge).toBeFalsy();
      return Response.json({});
    }
    expect(request.headers.get('Authorization')).toBe('Bearer ' + session.access_token);
    if (url.pathname === '/auth/v1/user') return Response.json(authUser);
    expect(url.pathname).toBe('/rest/v1/rpc/my_profile');
    return Response.json([profile]);
  });

  const { supabaseAuthApi } = await import('@/lib/supabaseApi');
  await supabaseAuthApi.requestMagicLink(profile.email);
  entries.clear();
  jest.resetModules();
  location.assign(callback + '#' + new URLSearchParams({
    access_token: session.access_token, refresh_token: session.refresh_token,
    expires_in: String(session.expires_in), token_type: session.token_type, type: 'magiclink',
  }));
  const { completeSupabaseSignIn, startSupabaseOAuth } = await import('@/lib/supabaseApi');
  const result = await completeSupabaseSignIn();
  expect(result.data).toEqual({ user: profile, token: session.access_token });
  expect(requests).toEqual(['POST /auth/v1/otp', 'GET /auth/v1/user', 'POST /rest/v1/rpc/my_profile']);
  await startSupabaseOAuth();
  expect(location.searchParams.get('code_challenge_method')?.toLowerCase()).toBe('s256');
});
