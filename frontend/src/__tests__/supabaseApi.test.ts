import { getSupabase } from '@/lib/supabase';
import { result, supabaseAuthApi, supabaseProfile, supabaseItineraryApi } from '@/lib/supabaseApi';

jest.mock('@/lib/supabase', () => ({ getSupabase: jest.fn() }));

const user = { id: 'profile-id', email: 'member@example.test', name: 'Member', avatar: null };
const signInWithIdToken = jest.fn();
const getSession = jest.fn();
const rpc = jest.fn();
const from = jest.fn();

beforeEach(() => {
  jest.resetAllMocks();
  (getSupabase as jest.Mock).mockReturnValue({ auth: { signInWithIdToken, getSession }, rpc, from });
  signInWithIdToken.mockResolvedValue({ error: null });
  getSession.mockResolvedValue({ data: { session: { access_token: 'supabase-session' } }, error: null });
  rpc.mockResolvedValue({ data: [user], error: null });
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
