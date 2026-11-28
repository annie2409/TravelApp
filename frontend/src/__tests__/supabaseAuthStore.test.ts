import { useAuthStore } from '@/lib/stores/authStore';
import { supabaseSession } from '@/lib/supabaseApi';
import { getSupabase } from '@/lib/supabase';

jest.mock('@/lib/supabase', () => ({ getSupabase: jest.fn() }));
jest.mock('@/lib/supabaseApi', () => ({ supabaseSession: jest.fn() }));

it('does not restore a session if the user signed out while hydration was running', async () => {
  let resolveSession!: (session: { data: { user: { id: string; name: string; email: string }; token: string } }) => void;
  (getSupabase as jest.Mock).mockReturnValue({ auth: { onAuthStateChange: jest.fn(), signOut: jest.fn().mockResolvedValue({ error: null }) } });
  (supabaseSession as jest.Mock).mockReturnValue(new Promise(resolve => { resolveSession = resolve; }));
  useAuthStore.getState().hydrate();
  useAuthStore.getState().clearAuth();
  resolveSession({ data: { user: { id: 'member', name: 'Member', email: 'member@example.test' }, token: 'late-token' } });
  await Promise.resolve();
  expect(useAuthStore.getState().user).toBeNull();
  expect(localStorage.getItem('ws_token')).toBeNull();
});

it('discards a cached legacy account when Supabase has no active session', async () => {
  localStorage.setItem('ws_token', 'cached-token');
  localStorage.setItem('ws_user', JSON.stringify({ id: 'cached-user' }));
  (getSupabase as jest.Mock).mockReturnValue({ auth: { onAuthStateChange: jest.fn() } });
  (supabaseSession as jest.Mock).mockRejectedValueOnce(new Error('Please sign in again.'));

  await useAuthStore.getState().hydrate();

  expect(useAuthStore.getState()).toMatchObject({ user: null, token: null, isLoading: false });
  expect(localStorage.getItem('ws_token')).toBeNull();
  expect(localStorage.getItem('ws_user')).toBeNull();
});
