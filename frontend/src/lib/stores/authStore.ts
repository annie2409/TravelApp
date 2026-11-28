// src/lib/stores/authStore.ts
import { getSupabase } from '@/lib/supabase';
import { supabaseSession } from '@/lib/supabaseApi';
import { create } from 'zustand';
import { User } from '@/types';

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  setAuth: (user: User, token: string) => void;
  setUser: (user: User) => void;
  clearAuth: () => void;
  hydrate: () => Promise<void>;
}

let authRevision = 0;
let authListenerStarted = false;

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isLoading: true,

  setAuth: (user, token) => {
    authRevision++;
    set({ user, token, isLoading: false });
  },

  setUser: (user) => set({ user }),

  clearAuth: () => {
    authRevision++;
    set({ user: null, token: null, isLoading: false });
    void getSupabase().auth.signOut();
  },

  hydrate: async () => {
    const revision = ++authRevision;
    try {
      // The SDK owns persisted sessions. Discard previous versions' duplicate credentials.
      localStorage.removeItem('ws_token');
      localStorage.removeItem('ws_user');
      if (!authListenerStarted) {
        getSupabase().auth.onAuthStateChange((event, session) => {
          if (event === 'SIGNED_OUT') {
            authRevision++;
            set({ user: null, token: null, isLoading: false });
          } else if (event === 'TOKEN_REFRESHED' && session) {
            set({ token: session.access_token });
          }
        });
        authListenerStarted = true;
      }
      const { data } = await supabaseSession();
      if (revision === authRevision) set({ user: data.user, token: data.token, isLoading: false });
    } catch {
      if (revision === authRevision) set({ user: null, token: null, isLoading: false });
    }
  },
}));
