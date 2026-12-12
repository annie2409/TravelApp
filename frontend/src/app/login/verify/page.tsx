'use client';
// src/app/login/verify/page.tsx
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getApiErrorMessage } from '@/lib/api';
import {
  buildLoginHref,
  consumeAuthReturnPath,
  peekAuthReturnContext,
} from '@/lib/authRedirect';
import AppearanceControl from '@/components/ui/AppearanceControl';
import { completeSupabaseSignIn } from '@/lib/supabaseApi';
import { useAuthStore } from '@/lib/stores/authStore';

function VerifySignInContent() {
  const router = useRouter();
  const setAuth = useAuthStore((state) => state.setAuth);
  const verification = useRef<ReturnType<typeof completeSupabaseSignIn> | null>(null);
  const capturedNext = useRef<string | null>(null);
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(true);

  useEffect(() => {
    let active = true;
    if (capturedNext.current === null && typeof window !== 'undefined') {
      capturedNext.current = new URLSearchParams(window.location.search).get('next');
    }
    // React may replay this effect. Each callback can redeem its code only once.
    verification.current ??= completeSupabaseSignIn();
    // The callback already captured its parameters. Remove credentials from browser history immediately.
    window.history.replaceState(window.history.state, '', window.location.pathname);
    verification.current
      .then(({ data }) => {
        if (!active) return;
        setAuth(data.user, data.token);
        const destination = consumeAuthReturnPath(capturedNext.current);
        router.replace(destination);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(getApiErrorMessage(err, 'Sign-in failed. Please try again.'));
        setVerifying(false);
      });
    return () => {
      active = false;
    };
  }, [router, setAuth]);

  const handleBackToSignIn = () => {
    const pending = peekAuthReturnContext(capturedNext.current);
    if (pending) {
      router.push(
        buildLoginHref({
          nextPath: pending.nextPath,
          mode: pending.mode,
          tripName: pending.tripName,
          intent: pending.intent,
        })
      );
      return;
    }
    router.push('/login');
  };

  return (
    <div className="card p-8 text-center max-w-sm w-full space-y-6 animate-fade-in">
      <div className="flex justify-center">
        <svg width="40" height="40" viewBox="0 0 32 32" fill="none" className="text-[var(--accent-primary)]">
          <circle cx="16" cy="16" r="14" stroke="currentColor" strokeWidth="1.5" />
          <path
            d="M8 16 C8 10 16 6 16 6 C16 6 24 10 24 16 C24 22 16 26 16 26 C16 26 8 22 8 16Z"
            stroke="currentColor"
            strokeWidth="1.5"
            fill="none"
          />
        </svg>
      </div>

      {verifying && (
        <div className="space-y-4">
          <div className="flex justify-center">
            <div className="w-8 h-8 border-2 border-[var(--accent-primary)] border-t-transparent rounded-full animate-spin" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-semibold text-[var(--text-primary)]">Verifying sign-in</h3>
            <p className="text-xs text-[var(--text-muted)]">Signing you in to WanderSync...</p>
          </div>
        </div>
      )}

      {error && (
        <div className="space-y-4">
          <div className="space-y-1">
            <h3 className="text-lg font-semibold text-[var(--status-danger-fg)]">Sign-in Failed</h3>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{error}</p>
          </div>
          <button
            onClick={handleBackToSignIn}
            className="btn-primary w-full justify-center min-h-11"
          >
            Go Back to Sign In
          </button>
        </div>
      )}
    </div>
  );
}

export default function VerifySignInPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg-primary)] px-4 relative">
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

      <VerifySignInContent />
    </div>
  );
}
