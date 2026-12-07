import { create } from 'zustand';

import {
  completeAuthCallback,
  readSession,
  requestMagicLink,
  signOut,
  startGoogleOAuth,
} from '@/lib/auth/session';
import { isSupabaseConfigured } from '@/lib/supabase';
import type { User } from '@/types/user';

type AuthState = {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  configured: boolean;
  setAuth: (user: User, token: string) => void;
  setUser: (user: User) => void;
  clearAuth: () => Promise<void>;
  hydrate: () => Promise<void>;
  sendMagicLink: (email: string) => Promise<void>;
  beginGoogleSignIn: () => Promise<{ url: string; redirectTo: string }>;
  finishAuthUrl: (url: string) => Promise<void>;
};

let authRevision = 0;
let authListenerStarted = false;

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: null,
  isLoading: true,
  configured: isSupabaseConfigured(),

  setAuth: (user, token) => {
    authRevision += 1;
    set({ user, token, isLoading: false });
  },

  setUser: (user) => {
    set({ user });
  },

  clearAuth: async () => {
    authRevision += 1;
    set({ user: null, token: null, isLoading: false });
    if (get().configured) {
      await signOut();
    }
  },

  hydrate: async () => {
    const revision = ++authRevision;
    if (!isSupabaseConfigured()) {
      set({ configured: false, user: null, token: null, isLoading: false });
      return;
    }

    set({ configured: true });

    try {
      const { getSupabase } = await import('@/lib/supabase');
      if (!authListenerStarted) {
        getSupabase().auth.onAuthStateChange((event, session) => {
          if (event === 'SIGNED_OUT') {
            authRevision += 1;
            set({ user: null, token: null, isLoading: false });
          } else if (event === 'TOKEN_REFRESHED' && session) {
            set({ token: session.access_token });
          }
        });
        authListenerStarted = true;
      }

      const session = await readSession();
      if (revision === authRevision) {
        set({
          user: session.user,
          token: session.token,
          isLoading: false,
        });
      }
    } catch {
      if (revision === authRevision) {
        set({ user: null, token: null, isLoading: false });
      }
    }
  },

  sendMagicLink: async (email) => {
    await requestMagicLink(email.trim());
  },

  beginGoogleSignIn: async () => startGoogleOAuth(),

  finishAuthUrl: async (url) => {
    try {
      const session = await completeAuthCallback(url);
      get().setAuth(session.user, session.token);
    } catch (err) {
      // openAuthSessionAsync and the deep-link route can race on the same
      // one-time code. If a session already landed, treat that as success.
      try {
        const existing = await readSession();
        get().setAuth(existing.user, existing.token);
      } catch {
        throw err;
      }
    }
  },
}));
