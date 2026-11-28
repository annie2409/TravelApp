import { getMagicLinkSender, getSupabase } from '@/lib/supabase';
import { completeSupabaseSignIn, result, startSupabaseOAuth, supabaseAuthApi, supabaseProfile, supabaseItineraryApi } from '@/lib/supabaseApi';

jest.mock('@/lib/supabase', () => ({ getMagicLinkSender: jest.fn(), getSupabase: jest.fn() }));

const user = { id: 'profile-id', email: 'member@example.test', name: 'Member', avatar: null };
const signInWithIdToken = jest.fn();
const signInWithOAuth = jest.fn();
const signInWithOtp = jest.fn();
const exchangeCodeForSession = jest.fn();
const setSession = jest.fn();
const getSession = jest.fn();
const rpc = jest.fn();
const from = jest.fn();

beforeEach(() => {
  jest.resetAllMocks();
  window.history.replaceState(null, '', '/login');
  (getSupabase as jest.Mock).mockReturnValue({ auth: { signInWithIdToken, signInWithOAuth, exchangeCodeForSession, setSession, getSession }, rpc, from });
  (getMagicLinkSender as jest.Mock).mockReturnValue({ auth: { signInWithOtp } });
  signInWithIdToken.mockResolvedValue({ error: null });
  getSession.mockResolvedValue({ data: { session: { access_token: 'supabase-session' } }, error: null });
  rpc.mockResolvedValue({ data: [user], error: null });
});

it('sends Google through Supabase and returns only to the current site callback', async () => {
  window.history.replaceState(null, '', '/login?redirect_to=https%3A%2F%2Felsewhere.example');
  signInWithOAuth.mockResolvedValue({ error: null });
  await startSupabaseOAuth();
  expect(signInWithOAuth).toHaveBeenCalledWith({ provider: 'google', options: { redirectTo: `${window.location.origin}/login/verify` } });
});

it('uses the stateless email sender for cross-device magic links', async () => {
  signInWithOtp.mockResolvedValue({ error: null });
  await supabaseAuthApi.requestMagicLink(user.email);
  expect(signInWithOtp).toHaveBeenCalledWith({ email: user.email, options: { emailRedirectTo: `${window.location.origin}/login/verify` } });
  expect(getSupabase).not.toHaveBeenCalled();
});

it('uses the redeemed OAuth session and loads its profile', async () => {
  window.history.replaceState(null, '', '/login/verify?code=return-code');
  exchangeCodeForSession.mockResolvedValue({ data: { session: { access_token: 'new-session' } }, error: null });
  await expect(completeSupabaseSignIn()).resolves.toEqual({ data: { user, token: 'new-session' } });
  expect(exchangeCodeForSession).toHaveBeenCalledWith('return-code');
  expect(rpc).toHaveBeenCalledWith('my_profile');
  expect(getSession).not.toHaveBeenCalled();
});

it('rejects an invalid PKCE code even with an existing session', async () => {
  window.history.replaceState(null, '', '/login/verify?code=expired');
  exchangeCodeForSession.mockResolvedValue({ data: { session: null }, error: new Error('private provider detail') });
  await expect(completeSupabaseSignIn()).rejects.toThrow('invalid or expired');
  expect(getSession).not.toHaveBeenCalled();
  expect(rpc).not.toHaveBeenCalled();
});

it.each(['?error=access_denied', '#error=access_denied', '?code=unused#error_description=not-authorized'])(
  'rejects a failed redirect before reading a cached session (%s)', async suffix => {
    window.history.replaceState(null, '', `/login/verify${suffix}`);
    await expect(completeSupabaseSignIn()).rejects.toThrow();
    expect(getSupabase).not.toHaveBeenCalled();
  },
);

it('restores an existing email-link session through the SDK', async () => {
  window.history.replaceState(null, '', '/login/verify#access_token=email-access&refresh_token=email-refresh&type=magiclink');
  setSession.mockResolvedValue({ data: { session: { access_token: 'email-access' } }, error: null });
  await expect(completeSupabaseSignIn()).resolves.toEqual({ data: { user, token: 'email-access' } });
  expect(setSession).toHaveBeenCalledWith({ access_token: 'email-access', refresh_token: 'email-refresh' });
  expect(exchangeCodeForSession).not.toHaveBeenCalled();
});

it('exchanges a Google credential with Supabase and loads the authorized app profile', async () => {
  await expect(supabaseAuthApi.googleLogin('google-credential')).resolves.toEqual({ data: { user, token: 'supabase-session' } });
  expect(signInWithIdToken).toHaveBeenCalledWith({ provider: 'google', token: 'google-credential' });
  expect(rpc).toHaveBeenCalledWith('my_profile');
});

it('does not load or create a profile after Google rejects a credential', async () => {
  signInWithIdToken.mockResolvedValue({ error: new Error('Invalid Google token') });
  await expect(supabaseAuthApi.googleLogin('invalid')).rejects.toThrow('Invalid Google token');
  expect(rpc).not.toHaveBeenCalled();
});

it('rejects an expired magic-link session instead of trusting legacy local storage', async () => {
  localStorage.setItem('ws_token', 'old-express-token');
  getSession.mockResolvedValue({ data: { session: null }, error: null });
  await expect(supabaseAuthApi.verifyMagicLink()).rejects.toThrow('Please sign in again.');
});

it('rejects malformed profile responses', async () => {
  rpc.mockResolvedValue({ data: [{ id: 'id', name: 'No email' }], error: null });
  await expect(supabaseProfile()).rejects.toThrow('Invalid account profile.');
});

it('shows a safe permission error from database authorization', async () => {
  await expect(result(Promise.resolve({ data: null, error: { code: '42501', message: 'internal relation details' } }))).rejects.toThrow('You do not have permission');
});

it('clears an optional activity date without sending an invalid SQL timestamp', async () => {
  const single = jest.fn().mockResolvedValue({ data: { id: 'item', date: null }, error: null });
  const select = jest.fn().mockReturnValue({ single });
  const eq = jest.fn().mockReturnValue({ select });
  const update = jest.fn().mockReturnValue({ eq });
  from.mockReturnValue({ update });
  await supabaseItineraryApi.update('item', { title: 'Stop', date: '' });
  expect(update).toHaveBeenCalledWith({ title: 'Stop', date: null });
});
