'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import BrandMark from '@/components/brand/BrandMark';
import { format } from 'date-fns';
import { ItineraryItem, SharedTripItem, SharedTripPreview } from '@/types';
import { getApiErrorMessage, tripsApi } from '@/lib/api';
import { buildLoginHref, stashAuthReturnContext } from '@/lib/authRedirect';
import { useAuthStore } from '@/lib/stores/authStore';
import { useTripStore } from '@/lib/stores/tripStore';
import AppearanceControl from '@/components/ui/AppearanceControl';
import MapComponent from '@/components/map/MapComponent';
import { isFallbackShareToken } from '@/lib/shareSnapshot';
import CopyItineraryModal from '@/components/trip/CopyItineraryModal';
import SharedItineraryTimeline from '@/components/trip/SharedItineraryTimeline';

type SharedTab = 'itinerary' | 'map';

export default function SharedTripPage() {
  const params = useParams();
  const router = useRouter();
  const rawToken = params.token as string;
  const shareToken = useMemo(() => {
    try {
      return decodeURIComponent(rawToken);
    } catch {
      return rawToken;
    }
  }, [rawToken]);

  const user = useAuthStore((s) => s.user);
  const isAuthLoading = useAuthStore((s) => s.isLoading);
  const hydrate = useAuthStore((s) => s.hydrate);
  const setFocusedItemId = useTripStore((s) => s.setFocusedItemId);

  const [sharedTrip, setSharedTrip] = useState<SharedTripPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<SharedTab>('itinerary');

  const [showCopy, setShowCopy] = useState(false);

  // Join request composer state
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [requestNote, setRequestNote] = useState('');
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [requestError, setRequestError] = useState('');

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    if (sp.get('requestJoin') === '1') {
      setShowRequestForm(true);
    }
  }, []);

  const loadSharedTrip = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await tripsApi.getShared(shareToken);
      setSharedTrip(res.data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid or expired share link'));
    } finally {
      setLoading(false);
    }
  }, [shareToken]);

  useEffect(() => {
    if (isAuthLoading) return;
    void loadSharedTrip();
  }, [isAuthLoading, user?.id, loadSharedTrip]);

  const mapItems: ItineraryItem[] = useMemo(() => {
    if (!sharedTrip) return [];
    return sharedTrip.itineraryItems.map((item) => ({
      ...item,
      createdById: '',
      createdAt: '',
      updatedAt: '',
      createdBy: { id: '', email: '', name: sharedTrip.ownerName },
    }));
  }, [sharedTrip]);

  const goToAuthForJoin = (mode: 'signup' | 'login') => {
    const nextPath = `/share/${encodeURIComponent(shareToken)}?requestJoin=1`;
    stashAuthReturnContext({
      nextPath,
      mode,
      tripName: sharedTrip?.name ?? null,
      intent: 'share-request',
    });
    router.push(
      buildLoginHref({
        nextPath,
        mode,
        tripName: sharedTrip?.name ?? null,
        intent: 'share-request',
      })
    );
  };

  const handleSubmitJoinRequest = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!user) {
      goToAuthForJoin('signup');
      return;
    }
    setSubmittingRequest(true);
    setRequestError('');
    try {
      const res = await tripsApi.requestToJoin(shareToken, requestNote);
      if (res.data.status === 'ALREADY_MEMBER') {
        router.push(`/trip/${res.data.tripId}`);
        return;
      }
      setSharedTrip((prev) =>
        prev ? { ...prev, requestStatus: 'PENDING' } : prev
      );
      setShowRequestForm(false);
    } catch (err) {
      setRequestError(getApiErrorMessage(err, 'Could not submit join request.'));
    } finally {
      setSubmittingRequest(false);
    }
  };

  const handleSelectMapStop = (item: SharedTripItem) => {
    setFocusedItemId(item.id);
    setActiveTab('map');
  };

  if (loading || isAuthLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--canvas)] px-4">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-[var(--accent-primary)] border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-[var(--text-muted)]">Loading shared trip…</p>
        </div>
      </div>
    );
  }

  if (error || !sharedTrip) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--canvas)] px-4 pt-16 pb-6 sm:py-16 relative">
        <div className="absolute top-4 right-4 z-30">
          <AppearanceControl variant="compact" />
        </div>
        <div className="card p-4 sm:p-8 [overflow-wrap:anywhere] max-w-sm w-full text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] flex items-center justify-center mx-auto">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-[var(--status-danger-fg)]">
              <circle cx="12" cy="12" r="10" />
              <path d="M15 9l-6 6M9 9l6 6" />
            </svg>
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Shared trip unavailable
            </h2>
            <p className="text-sm text-[var(--text-muted)]">
              {error || 'This share link may have expired or is invalid.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => router.push(user ? '/dashboard' : '/login')}
            className="btn-primary w-full justify-center min-h-11"
          >
            {user ? 'Go to Dashboard' : 'Go to WanderSync'}
          </button>
        </div>
      </div>
    );
  }

  const isPending = sharedTrip.requestStatus === 'PENDING';

  return (
    <div className="min-h-screen bg-[var(--canvas)] flex flex-col">
      {/* Sticky Read-Only Top Bar */}
      <header className="border-b border-[var(--border-subtle)] bg-[var(--canvas)]/95 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => router.push(user ? '/dashboard' : '/login')}
              aria-label="WanderSync"
              className="inline-flex min-h-11 min-w-11 justify-center items-center gap-2 shrink-0 text-[var(--accent-text)] hover:opacity-85 transition-opacity"
            >
              <BrandMark />
              <span className="font-display font-semibold tracking-tight hidden sm:inline">
                WanderSync
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <AppearanceControl variant="compact" />
            {sharedTrip.isMember ? (
              <button
                type="button"
                onClick={() => router.push(`/trip/${sharedTrip.id}`)}
                className="btn-primary text-xs px-2 sm:px-3.5 py-2 min-h-11"
              >
                Open Full Trip
              </button>
            ) : !user ? (
              <>
                <button
                  type="button"
                  onClick={() => goToAuthForJoin('login')}
                  className="btn-ghost text-xs px-2 sm:px-3 py-2 min-h-11"
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={() => goToAuthForJoin('signup')}
                  className="btn-primary text-xs px-2 sm:px-3.5 py-2 min-h-11"
                >
                  Request to Join
                </button>
              </>
            ) : isPending ? (
              <span className="badge-warning">Request Pending</span>
            ) : (
              <button
                type="button"
                onClick={() => setShowRequestForm(true)}
                className="btn-primary text-xs px-2 sm:px-3.5 py-2 min-h-11"
              >
                Request to Join
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Hero Trip Summary + Collaboration CTA Card */}
      <section className="border-b border-[var(--border-subtle)] bg-[var(--surface)]">
        <div className="max-w-6xl mx-auto px-4 py-6 sm:py-8 space-y-5 [overflow-wrap:anywhere]">
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
            <div className="space-y-2 min-w-0">
              <span className="badge-sage">Read-only preview</span>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] tracking-tight">
                {sharedTrip.name}
              </h1>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-[var(--text-secondary)]">
                {sharedTrip.destination && (
                  <span className="inline-flex items-center gap-1.5">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" />
                      <circle cx="12" cy="10" r="3" />
                    </svg>
                    {sharedTrip.destination}
                  </span>
                )}
                {(sharedTrip.startDate || sharedTrip.endDate) && (
                  <span className="text-[var(--text-muted)]">
                    {sharedTrip.startDate && format(new Date(sharedTrip.startDate), 'MMM d')}
                    {sharedTrip.startDate && sharedTrip.endDate && ' – '}
                    {sharedTrip.endDate && format(new Date(sharedTrip.endDate), 'MMM d, yyyy')}
                  </span>
                )}
                <span className="text-[var(--text-muted)]">
                  Organized by {sharedTrip.ownerName} · {sharedTrip.memberCount}{' '}
                  {sharedTrip.memberCount === 1 ? 'member' : 'members'}
                </span>
              </div>
              {sharedTrip.description && (
                <p className="text-sm text-[var(--text-secondary)] max-w-2xl pt-1">
                  {sharedTrip.description}
                </p>
              )}
            </div>
            {user && !sharedTrip.isSnapshotFallback && !isFallbackShareToken(shareToken) && (
              <>
                <button type="button" className="btn-secondary min-h-11 shrink-0 text-sm"
                  aria-haspopup="dialog" onClick={() => setShowCopy(true)}>
                  Copy itinerary
                </button>
                {showCopy && (
                  <CopyItineraryModal trip={sharedTrip} shareToken={shareToken}
                    isMember={sharedTrip.isMember} onClose={() => setShowCopy(false)} />
                )}
              </>
            )}
          </div>

          {/* Collaboration / Request-to-Join Callout */}
          {sharedTrip.isMember ? (
            <div className="rounded-2xl border border-[var(--status-success-border)] bg-[var(--status-success-bg)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-[var(--status-success-fg)]">
                  You&apos;re already a collaborator on this trip
                </p>
                <p className="text-xs text-[var(--status-success-fg)] opacity-90">
                  Switch to the full workspace to edit stops, vote on suggestions, and chat.
                </p>
              </div>
              <button
                type="button"
                onClick={() => router.push(`/trip/${sharedTrip.id}`)}
                className="btn-primary min-h-11 text-xs px-4 py-2.5 shrink-0"
              >
                Open Full Trip
              </button>
            </div>
          ) : isPending ? (
            <div
              role="status"
              className="rounded-2xl border border-[var(--status-success-border)] bg-[var(--status-success-bg)] p-4 space-y-1"
            >
              <p className="text-sm font-semibold text-[var(--status-success-fg)]">
                Join request sent — waiting for trip member approval
              </p>
              <p className="text-xs text-[var(--status-success-fg)] opacity-90">
                We notified the trip organizers. As soon as someone approves your request, this
                trip will appear in your dashboard with full edit access.
              </p>
            </div>
          ) : !user ? (
            <div className="rounded-2xl border border-[var(--accent-soft-border)] bg-[var(--accent-soft)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[var(--accent-soft-fg)]">
                  Want to help plan {sharedTrip.name}?
                </p>
                <p className="text-xs text-[var(--accent-soft-fg)]">
                  You&apos;re viewing a read-only itinerary. Create a free account or log in to
                  request edit access from the organizers.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => goToAuthForJoin('signup')}
                  className="btn-primary min-h-11 text-xs px-4 py-2.5"
                >
                  Sign up / Request to Join
                </button>
                <button
                  type="button"
                  onClick={() => goToAuthForJoin('login')}
                  className="btn-secondary min-h-11 text-xs px-3.5 py-2.5"
                >
                  Log in
                </button>
              </div>
            </div>
          ) : showRequestForm ? (
            <form
              onSubmit={handleSubmitJoinRequest}
              className="rounded-2xl border border-[var(--accent-soft-border)] bg-[var(--accent-soft)] p-4 space-y-3"
            >
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-[var(--accent-soft-fg)]">
                  Request edit access to {sharedTrip.name}
                </p>
                <p className="text-xs text-[var(--accent-soft-fg)]">
                  Signed in as <span className="font-semibold">{user.name}</span> ({user.email}).
                  Trip members can approve your request so you can add stops, vote, and chat.
                </p>
              </div>

              <div>
                <label htmlFor="join-request-note" className="label !text-[var(--accent-soft-fg)]">
                  Note for organizers (optional)
                </label>
                <input
                  id="join-request-note"
                  className="input"
                  placeholder="e.g., Hey! Excited to add dinner spots for Day 2."
                  maxLength={500}
                  value={requestNote}
                  onChange={(e) => setRequestNote(e.target.value)}
                  disabled={submittingRequest}
                />
              </div>

              {requestError && (
                <p role="alert" className="text-xs font-medium text-[var(--status-danger-fg)]">
                  {requestError}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRequestForm(false)}
                  disabled={submittingRequest}
                  className="btn-secondary text-xs px-3.5 py-2"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingRequest}
                  className="btn-primary text-xs px-4 py-2"
                >
                  {submittingRequest ? 'Sending Request…' : 'Send Join Request'}
                </button>
              </div>
            </form>
          ) : (
            <div className="rounded-2xl border border-[var(--accent-soft-border)] bg-[var(--accent-soft)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-[var(--accent-soft-fg)]">
                  Want to collaborate on {sharedTrip.name}?
                </p>
                <p className="text-xs text-[var(--accent-soft-fg)]">
                  Request edit access to add activities, vote on suggestions, and join group chat.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRequestForm(true)}
                className="btn-primary min-h-11 text-xs px-4 py-2.5 shrink-0"
              >
                Request to Join
              </button>
            </div>
          )}
        </div>

        {/* Read-Only Tabs: Itinerary & Map */}
        <div className="max-w-6xl mx-auto px-4 border-t border-[var(--border-subtle)]">
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('itinerary')}
              className={`tab-item ${activeTab === 'itinerary' ? 'tab-item-active' : ''}`}
            >
              Itinerary ({sharedTrip.itineraryItems.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('map')}
              className={`tab-item ${activeTab === 'map' ? 'tab-item-active' : ''}`}
            >
              Map
            </button>
          </div>
        </div>
      </section>

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-6">
        {activeTab === 'itinerary' ? (
          <SharedItineraryTimeline
            items={sharedTrip.itineraryItems}
            startDate={sharedTrip.startDate}
            endDate={sharedTrip.endDate}
            onSelectMapStop={handleSelectMapStop}
          />
        ) : (
          <MapComponent
            items={mapItems}
            tripId={sharedTrip.id}
            tripStartDate={sharedTrip.startDate}
          />
        )}
      </main>
    </div>
  );
}
