'use client';
// src/app/trip/[id]/page.tsx
import TripCommentCounts from '@/components/trip/TripCommentCounts';
import { useState, useEffect, Suspense } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { tripsApi, itineraryApi, chatApi, votingApi, notificationsApi } from '@/lib/api';
import { useAuthStore } from '@/lib/stores/authStore';
import { useTripStore } from '@/lib/stores/tripStore';
import { useTripRealtime } from '@/hooks/useTripRealtime';
import { Trip, Place } from '@/types';
import { TripPlaces } from '@/components/places/TripPlaces';
import ItineraryPanel from '@/components/itinerary/ItineraryPanel';
import ChatPanel from '@/components/chat/ChatPanel';
import VotingPanel from '@/components/voting/VotingPanel';
import MapComponent from '@/components/map/MapComponent';
import TripHeader from '@/components/ui/TripHeader';
import { dateForTripDay } from '@/lib/tripDates';
import PresenceBar from '@/components/ui/PresenceBar';

type Tab = 'itinerary' | 'saved' | 'map' | 'voting' | 'chat';

function TripPageContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const tripId = params.id as string;

  const { user, hydrate, isLoading } = useAuthStore();
  const store = useTripStore();

  const [mapDay, setMapDay] = useState<number>();
  const [plannedPlace, setPlannedPlace] = useState<Place>();
  const [trip, setTrip] = useState<Trip | null>(null);
  const activeTab = useTripStore(s => s.activeTab);
  const setActiveTab = useTripStore(s => s.setActiveTab);

  // Sync tab search parameter with activeTab state (including after auth hydration)
  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab && ['itinerary', 'saved', 'map', 'voting', 'chat'].includes(tab)) {
      setActiveTab(tab);
    }
  }, [searchParams, setActiveTab, user?.id, tripId]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Diagnostics states
  const [apiStatus, setApiStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [lastSuccessTime, setLastSuccessTime] = useState<string | null>(null);
  const [lastErrorMsg, setLastErrorMsg] = useState<string | null>(null);
  const [showDiagnostics, setShowDiagnostics] = useState(false);

  useTripRealtime(tripId);
  useEffect(() => {
    let active = true;
    const refresh = (event: Event) => {
      if ((event as CustomEvent<string>).detail !== tripId) return;
      void tripsApi.get(tripId).then(result => { if (active) setTrip(result.data); }).catch(() => {});
    };
    window.addEventListener('trip-dates-changed', refresh);
    return () => { active = false; window.removeEventListener('trip-dates-changed', refresh); };
  }, [tripId]);

  useEffect(() => { hydrate(); }, []);
  useEffect(() => {
    if (!isLoading && !user) router.push('/login');
  }, [user, isLoading]);

  useEffect(() => {
    if (user?.id && tripId) loadAll();
  }, [user?.id, tripId]);

  useEffect(() => {
    return () => store.reset();
  }, [tripId]);

  const loadAll = async () => {
    setLoadError(null);
    setApiStatus('loading');
    try {
      // First, fetch the trip record; if this fails, we want to fail fast and redirect
      const tripRes = await tripsApi.get(tripId);
      setTrip(tripRes.data);

      let fetchFailed = false;
      let errorMsgs: string[] = [];

      // Fetch the rest of the data in parallel with catch-handlers to avoid complete failure
      const [itemsRes, msgsRes, suggestionsRes, notifsRes, joinReqsRes] = await Promise.all([
        itineraryApi.list(tripId).catch(err => {
          console.error('[Frontend Flow Log] Failed to load itinerary items:', err);
          fetchFailed = true;
          errorMsgs.push('Itinerary items failed to load');
          return { data: store.items }; // Fallback to current items in store
        }),
        chatApi.messages(tripId).catch(err => {
          console.error('[Frontend Flow Log] Failed to load chat messages:', err);
          fetchFailed = true;
          errorMsgs.push('Chat messages failed to load');
          return { data: store.messages };
        }),
        votingApi.list(tripId).catch(err => {
          console.error('[Frontend Flow Log] Failed to load suggestions:', err);
          fetchFailed = true;
          errorMsgs.push('Suggestions failed to load');
          return { data: store.suggestions };
        }),
        notificationsApi.list().catch(err => {
          console.error('[Frontend Flow Log] Failed to load notifications:', err);
          fetchFailed = true;
          errorMsgs.push('Notifications failed to load');
          return { data: store.notifications };
        }),
        tripsApi.listJoinRequests(tripId).catch(() => ({ data: store.joinRequests })),
      ]);

      if (fetchFailed) {
        const warnText = 'Some details failed to load. The displayed information may be outdated.';
        setLoadError(warnText);
        setLastErrorMsg(errorMsgs.join(', '));
      } else {
        setLastErrorMsg(null);
      }

      store.setItems(itemsRes.data);
      store.setMessages(msgsRes.data);
      store.setSuggestions(suggestionsRes.data);
      store.setNotifications(notifsRes.data);
      store.setJoinRequests(joinReqsRes.data);

      setApiStatus('success');
      setLastSuccessTime(new Date().toLocaleTimeString());
    } catch (e: any) {
      console.error('[Frontend Flow Log] Failed to load trip data, redirecting to dashboard:', e);
      setApiStatus('error');
      setLastErrorMsg(e?.message || 'Failed to load trip');
      router.push('/dashboard');
    } finally {
      setLoading(false);
    }
  };

  if (loading || !trip) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-primary)]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-sand-400 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-[var(--text-muted)]">Loading trip...</p>
        </div>
      </div>
    );
  }

  const tabs: { id: Tab; label: string; icon: React.ReactNode; badge?: number }[] = [
    {
      id: 'itinerary', label: 'Itinerary',
      icon: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/></svg>,
    },
    {
      id: 'saved', label: 'Saved',
      icon: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v17l-7-5-7 5z"/></svg>,
    },
    {
      id: 'map', label: 'Map',
      icon: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7"/></svg>,
    },
    {
      id: 'voting', label: 'Suggest',
      icon: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 9V5a3 3 0 00-3-3l-4 9v11h11.28a2 2 0 002-1.7l1.38-9a2 2 0 00-2-2.3H14z"/><path d="M7 22H4a2 2 0 01-2-2v-7a2 2 0 012-2h3"/></svg>,
      badge: store.suggestions.length || undefined,
    },
    {
      id: 'chat', label: 'Chat',
      icon: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>,
      badge: store.messages.length ? undefined : undefined,
    },
  ];

  const refreshTripMembers = async () => {
    try {
      const tripRes = await tripsApi.get(tripId);
      setTrip(tripRes.data);
    } catch {
      // ignore transient refresh failure
    }
  };

  return (
    <div className="min-h-screen bg-[var(--canvas)] flex flex-col">
      <TripHeader
        trip={trip}
        onBack={() => router.push('/dashboard')}
        onTransportChanged={mode => setTrip(current => current?.id === trip.id
          ? { ...current, defaultTransportMode: mode } : current)}
        onDatesChanged={(updated) => {
          setTrip(updated);
          store.setItems(store.items.map(item => ({
            ...item, date: dateForTripDay(updated, item.dayIndex) || item.date,
          })));
          void itineraryApi.list(tripId).then(result => store.setItems(result.data)).catch(() => setLoadError('Trip dates saved. Retry to refresh activities.'));
        }}
        openInviteInitially={searchParams.get('invite') === '1'}
        onMembersChanged={() => {
          void refreshTripMembers();
        }}
      />
      {loadError && (
        <div className="bg-[var(--status-warning-bg)] border-b border-[var(--status-warning-border)] px-4 py-2 flex items-center justify-between text-xs font-medium text-[var(--status-warning-fg)]">
          <div className="flex items-center gap-2">
            <span>⚠️ {loadError}</span>
          </div>
          <button 
            onClick={loadAll}
            className="text-[var(--status-warning-fg)] hover:underline font-bold transition-colors"
          >
            Retry
          </button>
        </div>
      )}
      <PresenceBar users={store.onlineUsers} currentUserId={user!.id} />

      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col lg:flex-row lg:items-start">
      <nav aria-label="Trip planning"
        className="sticky top-14 z-30 flex shrink-0 gap-1 border-b border-[var(--border-subtle)] bg-[var(--surface)] p-1.5 lg:top-20 lg:ml-4 lg:mt-6 lg:w-44 lg:flex-col lg:rounded-2xl lg:border lg:p-2">
        {tabs.map(({ id, label, icon, badge }) => (
          <button
            key={id}
            onClick={() => { setMapDay(undefined); setActiveTab(id); }}
            aria-label={label}
            aria-current={activeTab === id ? 'page' : undefined}
            className={'relative flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-[11px] font-semibold transition-colors sm:flex-row sm:gap-2 sm:text-sm lg:justify-start lg:px-3 ' +
              (activeTab === id
                ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-fg)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]')}
          >
            {icon}
            {label}
            {badge && (
              <span className="absolute right-0 top-0 min-w-4 rounded-full bg-[var(--accent-primary)] px-1 text-[10px] font-bold text-[var(--accent-primary-fg)] sm:static lg:ml-auto">
                {badge}
              </span>
            )}
          </button>
        ))}
      </nav>

      {/* Content */}
      <TripCommentCounts key={`${user!.id}:${tripId}`} tripId={tripId}>
        <div className="min-w-0 flex-1 w-full px-4 py-3 sm:py-5">
          {activeTab === 'itinerary' && (
            <ItineraryPanel onShowDayMap={day => {
              store.setFocusedItemId(null);
              setMapDay(day);
              setActiveTab('map');
            }} tripId={tripId} userId={user!.id} trip={trip}
              initialPlace={plannedPlace} onFinishPlan={() => setPlannedPlace(undefined)} />
          )}
          {activeTab === 'saved' && (
            <TripPlaces key={user!.id + tripId} userId={user!.id} tripId={tripId}
              onPlan={(place) => { setPlannedPlace(place); setActiveTab('itinerary'); }} />
          )}
          {activeTab === 'map' && (
            <MapComponent initialDay={mapDay} defaultMode={trip.defaultTransportMode} items={store.items} tripId={tripId} tripStartDate={trip.startDate}
              onReorder={store.reorderItems} />
          )}
          {activeTab === 'voting' && (
            <VotingPanel tripId={tripId} userId={user!.id} />
          )}
          {activeTab === 'chat' && (
            <ChatPanel tripId={tripId} userId={user!.id} userName={user!.name} />
          )}
        </div>
      </TripCommentCounts>
      </div>

      {/* Development Diagnostics Panel */}
      {process.env.NODE_ENV === 'development' && (
        <div className="fixed bottom-4 right-4 z-50 max-w-[min(24rem,calc(100vw-2rem))] rounded-xl border border-[var(--border)] bg-[var(--surface)]/95 p-3 text-[10px] text-[var(--text-secondary)] shadow-lg backdrop-blur-md hidden sm:block">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-1.5 mb-1.5 font-bold text-[var(--text-primary)]">
            <span>⚙️ DEV DIAGNOSTICS</span>
            <button 
              onClick={() => setShowDiagnostics(!showDiagnostics)} 
              className="text-[var(--accent-text)] hover:underline font-semibold ml-4"
            >
              {showDiagnostics ? 'Hide' : 'Show'}
            </button>
          </div>
          {showDiagnostics && (
            <div className="space-y-1 font-mono">
              <div><span className="text-[var(--text-muted)]">Days Loaded:</span> <span className="text-[var(--status-success-fg)]">{new Set(store.items.map(i => i.dayIndex)).size}</span></div>
              <div><span className="text-[var(--text-muted)]">Activities Loaded:</span> <span className="text-[var(--status-success-fg)]">{store.items.length}</span></div>
              <div>
                <span className="text-[var(--text-muted)]">API Status:</span>{' '}
                <span className={`font-bold uppercase ${
                  apiStatus === 'success' ? 'text-[var(--status-success-fg)]' :
                  apiStatus === 'loading' ? 'text-[var(--status-info-fg)] animate-pulse' :
                  apiStatus === 'error' ? 'text-[var(--status-danger-fg)]' : 'text-[var(--text-muted)]'
                }`}>{apiStatus}</span>
              </div>
              <div><span className="text-[var(--text-muted)]">Last Success:</span> <span className="text-[var(--status-success-fg)]">{lastSuccessTime || 'None'}</span></div>
              {lastErrorMsg && (
                <div className="border-t border-[var(--border-subtle)] mt-1.5 pt-1.5 text-[var(--status-danger-fg)] text-[9px] whitespace-pre-wrap leading-tight">
                  <span className="text-[var(--text-muted)] font-bold font-sans">ERROR:</span> {lastErrorMsg}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function TripPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-primary)]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-sand-400 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-[var(--text-muted)]">Loading trip...</p>
        </div>
      </div>
    }>
      <TripPageContent />
    </Suspense>
  );
}
