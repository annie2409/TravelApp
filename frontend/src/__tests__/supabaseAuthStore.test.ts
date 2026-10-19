import { useAuthStore } from '@/lib/stores/authStore';
import { supabaseSession } from '@/lib/supabaseApi';
import { getSupabase } from '@/lib/supabase';

jest.mock('@/lib/supabase', () => ({ usesSupabase: () => true, getSupabase: jest.fn() }));
jest.mock('@/lib/supabaseApi', () => ({ supabaseSession: jest.fn() }));
jest.mock('@/lib/socket', () => ({ connectSocket: jest.fn(), disconnectSocket: jest.fn() }));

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
