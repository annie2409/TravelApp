'use client';
// src/app/join/[code]/page.tsx
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { TripInvitePreview } from '@/types';
import { getApiErrorMessage, tripsApi } from '@/lib/api';
import { buildLoginHref, stashAuthReturnContext } from '@/lib/authRedirect';
import AppearanceControl from '@/components/ui/AppearanceControl';
import { useAuthStore } from '@/lib/stores/authStore';

export default function JoinPage() {
  const params = useParams();
  const router = useRouter();
  const rawCode = params.code as string;
  const code = useMemo(() => {
    try {
      return decodeURIComponent(rawCode);
    } catch {
      return rawCode;
    }
  }, [rawCode]);

  const user = useAuthStore((s) => s.user);
  const hydrate = useAuthStore((s) => s.hydrate);
  const isLoading = useAuthStore((s) => s.isLoading);

  const [preview, setPreview] = useState<TripInvitePreview | null>(null);
  const [previewLoaded, setPreviewLoaded] = useState(false);
  const [status, setStatus] = useState<'loading' | 'prompt-auth' | 'joining' | 'error'>('loading');
  const [error, setError] = useState('');

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  const joinTrip = useCallback(async () => {
    setStatus('joining');
    try {
      const res = await tripsApi.join(code);
      router.replace(`/trip/${res.data.tripId}`);
    } catch (err) {
      setStatus('error');
      setError(getApiErrorMessage(err, 'Invalid or expired invite link'));
    }
  }, [code, router]);

  useEffect(() => {
    if (isLoading) return;
    let active = true;

    if (user) {
      void joinTrip();
      return () => {
        active = false;
      };
    }

    // Unauthenticated visitor: load safe invitation card metadata without exposing raw codes
    void (async () => {
      try {
        const res = await tripsApi.previewInvite(code);
        if (!active) return;
        setPreview(res.data);
        setPreviewLoaded(true);
        setStatus('prompt-auth');
      } catch (err) {
        if (!active) return;
        const msg = getApiErrorMessage(err, '');
        if (/invalid invite code/i.test(msg)) {
          setStatus('error');
          setError('Invalid or expired invite link');
        } else {
          // Network offline or pre-migration DB: still show generic invitation prompt safely
          setPreviewLoaded(true);
          setStatus('prompt-auth');
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [code, isLoading, joinTrip, user]);

  const goToAuth = (mode: 'signup' | 'login') => {
    const nextPath = `/join/${encodeURIComponent(code)}`;
    stashAuthReturnContext({
      nextPath,
      mode,
      tripName: preview?.name ?? null,
      intent: 'invite-join',
    });
    router.push(
      buildLoginHref({
        nextPath,
        mode,
        tripName: preview?.name ?? null,
        intent: 'invite-join',
      })
    );
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--canvas)] px-4 pt-16 pb-6 sm:py-16 relative">
      <div className="absolute top-4 right-4 z-30">
        <AppearanceControl variant="compact" />
      </div>

      <div className="card p-4 sm:p-8 [overflow-wrap:anywhere] max-w-md w-full text-center space-y-5 animate-fade-in">
        {status === 'loading' || status === 'joining' || (!previewLoaded && !user && status !== 'error') ? (
          <div className="py-4 space-y-4">
            <div className="w-10 h-10 border-2 border-[var(--accent-primary)] border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm text-[var(--text-secondary)]">
              {status === 'joining' ? 'Adding you as a trip collaborator…' : 'Loading invitation…'}
            </p>
          </div>
        ) : status === 'prompt-auth' ? (
          <>
            <div className="space-y-3">
              <div className="flex justify-center">
                <span className="badge-warm">Collaborator Invite · Edit Access</span>
              </div>
              <h1 className="font-display text-2xl font-semibold text-[var(--text-primary)] tracking-tight">
                {preview?.name ? `Join “${preview.name}”` : "You're invited to plan a trip"}
              </h1>
              {preview && (preview.destination || preview.startDate || preview.ownerName) && (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-4 py-3 text-xs text-[var(--text-secondary)] space-y-1">
                  {preview.destination && (
                    <p className="font-semibold text-[var(--text-primary)]">{preview.destination}</p>
                  )}
                  {(preview.startDate || preview.endDate) && (
                    <p className="text-[var(--text-muted)]">
                      {preview.startDate && format(new Date(preview.startDate), 'MMM d')}
                      {preview.startDate && preview.endDate && ' – '}
                      {preview.endDate && format(new Date(preview.endDate), 'MMM d, yyyy')}
                    </p>
                  )}
                  <p className="text-[var(--text-muted)]">
                    Invited by {preview.ownerName} · {preview.memberCount}{' '}
                    {preview.memberCount === 1 ? 'collaborator' : 'collaborators'}
                  </p>
                </div>
              )}
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Create a free WanderSync account or log in to join this trip with full edit access
                to the itinerary, suggestions, and group chat.
              </p>
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={() => goToAuth('signup')}
                className="btn-primary w-full justify-center min-h-11"
              >
                Create Account to Join
              </button>
              <button
                type="button"
                onClick={() => goToAuth('login')}
                className="btn-secondary w-full justify-center min-h-11"
              >
                Log In to Existing Account
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="w-12 h-12 rounded-2xl bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] flex items-center justify-center mx-auto">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="text-[var(--status-danger-fg)]"
              >
                <circle cx="12" cy="12" r="10" />
                <path d="M15 9l-6 6M9 9l6 6" />
              </svg>
            </div>
            <div className="space-y-1">
              <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                Couldn&apos;t join trip
              </h3>
              <p className="text-sm text-[var(--text-muted)]">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => router.push(user ? '/dashboard' : '/login')}
              className="btn-primary w-full justify-center min-h-11"
            >
              {user ? 'Go to Dashboard' : 'Go to Sign In'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
