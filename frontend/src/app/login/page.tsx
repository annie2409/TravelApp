'use client';
// src/app/login/page.tsx
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { authApi, getApiErrorMessage } from '@/lib/api';
import {
  AuthIntent,
  AuthMode,
  consumeAuthReturnPath,
  inferIntentFromNextPath,
  peekAuthReturnContext,
  sanitizeNextPath,
  stashAuthReturnContext,
} from '@/lib/authRedirect';
import AppearanceControl from '@/components/ui/AppearanceControl';
import { useAuthStore } from '@/lib/stores/authStore';
import { startSupabaseOAuth } from '@/lib/supabaseApi';

export default function LoginPage() {
  const router = useRouter();
  const hydrate = useAuthStore((state) => state.hydrate);
  const user = useAuthStore((state) => state.user);

  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [pendingMethod, setPendingMethod] = useState<'google' | 'email' | null>(null);
  const [magicLinkSent, setMagicLinkSent] = useState(false);
  const [mode, setMode] = useState<AuthMode>('login');
  const [nextPath, setNextPath] = useState<string | null>(null);
  const [tripName, setTripName] = useState<string | null>(null);
  const [intent, setIntent] = useState<AuthIntent | undefined>(undefined);
  const loading = pendingMethod !== null;

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const queryNext = sanitizeNextPath(params.get('next'));
    const queryMode = params.get('mode');
    const queryTrip = params.get('trip');
    const queryIntent = params.get('intent');

    if (queryNext) {
      const resolvedMode: AuthMode = queryMode === 'signup' ? 'signup' : 'login';
      const resolvedIntent: AuthIntent | undefined =
        queryIntent === 'share-request' || queryIntent === 'invite-join'
          ? queryIntent
          : inferIntentFromNextPath(queryNext);

      const stashed = stashAuthReturnContext({
        nextPath: queryNext,
        mode: resolvedMode,
        tripName: queryTrip,
        intent: resolvedIntent,
      });
      setNextPath(queryNext);
      setMode(resolvedMode);
      setTripName(stashed?.tripName ?? queryTrip ?? null);
      setIntent(resolvedIntent);
    } else {
      const existing = peekAuthReturnContext();
      if (existing) {
        setNextPath(existing.nextPath);
        if (queryMode === 'signup' || queryMode === 'login') {
          setMode(queryMode);
        } else if (existing.mode) {
          setMode(existing.mode);
        }
        setTripName(existing.tripName ?? null);
        setIntent(existing.intent);
      } else if (queryMode === 'signup') {
        setMode('signup');
      }
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    const queryNext =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('next')
        : null;
    const destination = consumeAuthReturnPath(queryNext ?? nextPath);
    router.push(destination);
  }, [nextPath, router, user]);

  const persistPendingReturn = () => {
    if (nextPath) {
      stashAuthReturnContext({
        nextPath,
        mode,
        tripName,
        intent,
      });
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setMagicLinkSent(false);
    setPendingMethod('google');
    persistPendingReturn();
    try {
      await startSupabaseOAuth();
    } catch {
      setError('Couldn’t start Google sign-in. Please try again or continue with email.');
    } finally {
      setPendingMethod(null);
    }
  };

  const handleMagicLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    setError('');
    setPendingMethod('email');
    setMagicLinkSent(false);
    persistPendingReturn();

    try {
      await authApi.requestMagicLink(email);
      setMagicLinkSent(true);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to send magic link'));
    } finally {
      setPendingMethod(null);
    }
  };

  const hasTripContext = Boolean(nextPath && (intent === 'share-request' || intent === 'invite-join'));

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg-primary)] px-4 py-10 relative">
      <div className="fixed top-4 right-4 z-30">
        <AppearanceControl variant="compact" />
      </div>
      {/* Background texture */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_-20%,var(--accent-dim),transparent)]" />
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23c5aa82' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E\")",
          }}
        />
      </div>

      <div className="relative w-full max-w-sm animate-fade-in">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 mb-3">
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none" className="text-[var(--accent-primary)]">
              <circle cx="16" cy="16" r="14" stroke="currentColor" strokeWidth="1.5" />
              <path
                d="M8 16 C8 10 16 6 16 6 C16 6 24 10 24 16 C24 22 16 26 16 26 C16 26 8 22 8 16Z"
                stroke="currentColor"
                strokeWidth="1.5"
                fill="none"
              />
              <path d="M16 6 L16 26M8 16 L24 16" stroke="currentColor" strokeWidth="1" strokeDasharray="2 2" />
            </svg>
            <span className="font-display text-2xl font-semibold text-[var(--accent-text)] tracking-tight">
              WanderSync
            </span>
          </div>
          <p className="text-sm text-[var(--text-secondary)]">Plan trips. Together.</p>
        </div>

        <div className="card p-7 sm:p-8 space-y-5">
          {hasTripContext && (
            <div className="rounded-xl border border-[var(--accent-soft-border)] bg-[var(--accent-soft)] px-3.5 py-2.5 text-left space-y-0.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-soft-fg)]">
                {intent === 'invite-join' ? 'Collaborator Invite' : 'Request Edit Access'}
              </p>
              <p className="text-xs font-medium text-[var(--accent-soft-fg)] leading-snug">
                {tripName
                  ? intent === 'invite-join'
                    ? `Sign in or create an account to join “${tripName}” with edit access.`
                    : `Sign in or create an account to request edit access to “${tripName}”.`
                  : intent === 'invite-join'
                    ? 'Sign in or create an account to join this trip with edit access.'
                    : 'Sign in or create an account to request edit access to this trip.'}
              </p>
            </div>
          )}

          {/* Mode toggle (Sign up vs Log in) */}
          <div className="flex justify-center">
            <div className="segmented w-full" role="tablist" aria-label="Account mode">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => setMode('login')}
                className={`segmented-item flex-1 ${mode === 'login' ? 'segmented-item-active' : ''}`}
              >
                Log In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                onClick={() => setMode('signup')}
                className={`segmented-item flex-1 ${mode === 'signup' ? 'segmented-item-active' : ''}`}
              >
                Create Account
              </button>
            </div>
          </div>

          <div className="text-center space-y-1">
            <h2 className="text-xl font-semibold text-[var(--text-primary)]">
              {mode === 'signup' ? 'Create your account' : 'Welcome to WanderSync'}
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              {mode === 'signup'
                ? 'New here? Sign up free with Google or email — no password needed'
                : 'Sign in or create a passwordless account below'}
            </p>
          </div>

          {/* Google sign-in */}
          <div className="space-y-3">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="flex h-10 w-full items-center justify-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] disabled:opacity-60 transition-colors"
            >
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48">
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.56 2.96-2.26 5.48-4.81 7.18l7.75 6.02c4.54-4.18 7.1-10.36 7.1-17.67Z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59A14.41 14.41 0 0 1 9.8 24c0-1.59.27-3.13.73-4.59l-7.98-6.19A23.78 23.78 0 0 0 0 24c0 3.87.93 7.52 2.56 10.78l7.97-6.19Z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.75-6.02c-2.15 1.45-4.92 2.32-8.15 2.32-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"
                />
              </svg>
              {pendingMethod === 'google' ? 'Opening Google…' : 'Continue with Google'}
            </button>
          </div>

          <div className="relative flex items-center justify-center py-1">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[var(--border-subtle)]" />
            </div>
            <span className="relative px-3 bg-[var(--surface)] text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider">
              Or
            </span>
          </div>

          {error && (
            <div
              role="alert"
              className="text-xs font-medium text-[var(--status-danger-fg)] bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] rounded-lg px-3 py-2"
            >
              {error}
            </div>
          )}

          {/* Magic Link Login / Signup */}
          <form onSubmit={handleMagicLinkSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="label">
                Email Address
              </label>
              <input
                id="login-email"
                className="input"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            {magicLinkSent && (
              <div className="text-xs text-[var(--status-success-fg)] bg-[var(--status-success-bg)] border border-[var(--status-success-border)] rounded-lg px-3 py-2 space-y-1">
                <p className="font-semibold">Check your inbox!</p>
                <p>
                  We sent a secure magic sign-in link to your email address.
                  {hasTripContext ? " Opening it will bring you right back to your trip." : ''}
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full justify-center"
            >
              {pendingMethod === 'email' ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                    />
                  </svg>
                  Sending link...
                </span>
              ) : (
                'Continue with Email'
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
