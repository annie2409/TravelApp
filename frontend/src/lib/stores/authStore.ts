// src/lib/stores/authStore.ts
import { getSupabase, usesSupabase } from '@/lib/supabase';
import { supabaseSession } from '@/lib/supabaseApi';
import { create } from 'zustand';
import { User } from '@/types';
import { connectSocket, disconnectSocket } from '@/lib/socket';

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  setAuth: (user: User, token: string) => void;
  setUser: (user: User) => void;
  clearAuth: () => void;
  hydrate: () => void;
}

let authRevision = 0;
let authListenerStarted = false;

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isLoading: true,

  setAuth: (user, token) => {
    authRevision++;
    localStorage.setItem('ws_token', token);
    localStorage.setItem('ws_user', JSON.stringify(user));
    if (!usesSupabase()) connectSocket(token);
    set({ user, token, isLoading: false });
  },

  setUser: (user) => set({ user }),

  clearAuth: () => {
    authRevision++;
    localStorage.removeItem('ws_token');
    localStorage.removeItem('ws_user');
    if (usesSupabase()) void getSupabase().auth.signOut();
    else disconnectSocket();
    set({ user: null, token: null, isLoading: false });
  },

  hydrate: () => {
    if (usesSupabase()) {
      const revision = ++authRevision;
      if (!authListenerStarted) {
        authListenerStarted = true;
        getSupabase().auth.onAuthStateChange((event, session) => {
          if (event === 'SIGNED_OUT') {
            authRevision++;
            localStorage.removeItem('ws_token'); localStorage.removeItem('ws_user');
            set({ user: null, token: null, isLoading: false });
          } else if (event === 'TOKEN_REFRESHED' && session) {
            localStorage.setItem('ws_token', session.access_token);
            set({ token: session.access_token });
          }
        });
      }
      void supabaseSession().then(({ data }) => {
        if (revision !== authRevision) return;
        localStorage.setItem('ws_token', data.token);
        localStorage.setItem('ws_user', JSON.stringify(data.user));
        set({ user: data.user, token: data.token, isLoading: false });
      }).catch(() => {
        if (revision !== authRevision) return;
        localStorage.removeItem('ws_token'); localStorage.removeItem('ws_user');
        set({ user: null, token: null, isLoading: false });
      });
      return;
    }
    try {
      const token = localStorage.getItem('ws_token');
      const userRaw = localStorage.getItem('ws_user');
      if (token && userRaw) {
        const user = JSON.parse(userRaw) as User;
        if (!usesSupabase()) connectSocket(token);
        set({ user, token, isLoading: false });
      } else {
        set({ isLoading: false });
      }
    } catch {
      set({ isLoading: false });
    }
  },
}));
