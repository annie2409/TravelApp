import { getSupabase } from './supabase';
import { supabaseItineraryApi, supabaseChatApi, supabaseVotingApi, supabaseNotificationsApi, supabaseTripsApi } from './supabaseApi';
import { useTripStore } from './stores/tripStore';
import type { PresenceUser, User } from '@/types';
import type { RealtimeChannel } from '@supabase/supabase-js';

const tripChannels = new Map<string, RealtimeChannel>();

/** Hold the live channel briefly so Strict Mode / fast remounts reclaim it. */
const DISPOSE_DELAY_MS = 75;

type TripLease = {
  refs: number;
  disposeTimer?: ReturnType<typeof setTimeout>;
  stop: () => void;
};

const leases = new Map<string, TripLease>();

export function sendSupabaseTyping(tripId: string, user: PresenceUser, isTyping: boolean) {
  void tripChannels.get(tripId)?.send({ type: 'broadcast', event: 'typing', payload: { ...user, isTyping } });
}

function releaseLease(tripId: string) {
  const lease = leases.get(tripId);
  if (!lease) return;
  lease.refs -= 1;
  if (lease.refs > 0) return;
  if (lease.disposeTimer) clearTimeout(lease.disposeTimer);
  lease.disposeTimer = setTimeout(() => {
    const current = leases.get(tripId);
    if (!current || current.refs > 0) return;
    leases.delete(tripId);
    current.stop();
  }, DISPOSE_DELAY_MS);
}

/**
 * Subscribe to the private trip realtime channel (broadcast + presence).
 *
 * Supabase `client.channel(topic)` reuses an existing topic while
 * `removeChannel` is still in flight. Re-registering presence on that
 * joined channel throws. We refcount + defer teardown, and await removal
 * of any zombie topic before binding handlers.
 */
export function subscribeSupabaseTrip(tripId: string, user: User, onError: (error: unknown) => void) {
  const existing = leases.get(tripId);
  if (existing) {
    if (existing.disposeTimer) {
      clearTimeout(existing.disposeTimer);
      existing.disposeTimer = undefined;
    }
    existing.refs += 1;
    return () => releaseLease(tripId);
  }

  const client = getSupabase();
  let disposed = false;
  let channel: RealtimeChannel | undefined;
  let refreshing = false;
  let pending = false;
  const typingTimers = new Map<string, ReturnType<typeof setTimeout>>();

  const refresh = async () => {
    if (disposed) return;
    if (refreshing) { pending = true; return; }
    refreshing = true;
    try {
      const [items, messages, suggestions, notifications, joinRequests] = await Promise.all([
        supabaseItineraryApi.list(tripId),
        supabaseChatApi.messages(tripId),
        supabaseVotingApi.list(tripId),
        supabaseNotificationsApi.list(),
        supabaseTripsApi.listJoinRequests?.(tripId)?.catch(() => ({ data: [] })) ??
          Promise.resolve({ data: [] }),
      ]);
      if (!disposed) {
        const store = useTripStore.getState();
        store.setItems(items.data); store.setMessages(messages.data);
        store.setSuggestions(suggestions.data); store.setNotifications(notifications.data);
        store.setJoinRequests?.(joinRequests.data);
      }
    } catch (error) { if (!disposed) onError(error); }
    finally {
      refreshing = false;
      if (pending) { pending = false; void refresh(); }
    }
  };

  const topic = `realtime:trip:${tripId}`;
  const refreshComments = () => window.dispatchEvent(new CustomEvent('trip-comments-changed', { detail: tripId }));
  const refreshTripDates = () => window.dispatchEvent(new CustomEvent('trip-dates-changed', { detail: tripId }));
  const onVisible = () => { if (document.visibilityState === 'visible') { void refresh(); refreshTripDates(); } };

  const lease: TripLease = {
    refs: 1,
    stop: () => {
      disposed = true;
      tripChannels.delete(tripId);
      document.removeEventListener('visibilitychange', onVisible);
      typingTimers.forEach(clearTimeout);
      if (channel) void client.removeChannel(channel);
      useTripStore.getState().setOnlineUsers([]);
    },
  };
  leases.set(tripId, lease);

  const start = async () => {
    for (;;) {
      if (disposed) return;
      const zombie = client.getChannels().find((candidate) => candidate.topic === topic);
      if (!zombie) break;
      await client.removeChannel(zombie);
    }
    if (disposed) return;

    channel = client.channel(`trip:${tripId}`, { config: { private: true, presence: { key: user.id } } });
    tripChannels.set(tripId, channel);

    channel.on('broadcast', { event: 'refresh' }, ({ payload }) => {
      if (payload?.table === 'trip_comments') refreshComments();
      else { if (payload?.table === 'trips') refreshTripDates(); void refresh(); }
    })
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        if (typeof payload.userId !== 'string' || typeof payload.name !== 'string' || typeof payload.isTyping !== 'boolean') return;
        const store = useTripStore.getState();
        store.setTyping(payload.userId, payload.name, payload.isTyping);
        clearTimeout(typingTimers.get(payload.userId));
        if (payload.isTyping) typingTimers.set(payload.userId, setTimeout(() => store.setTyping(payload.userId, payload.name, false), 3000));
      })
      .on('presence', { event: 'sync' }, () => {
        const presence = Object.values(channel!.presenceState<PresenceUser>()).flat();
        useTripStore.getState().setOnlineUsers(presence.filter((p, i) => presence.findIndex(other => other.userId === p.userId) === i));
      })
      .subscribe((status) => {
        if (disposed) return;
        if (status === 'SUBSCRIBED') {
          void channel!.track({ userId: user.id, name: user.name, avatar: user.avatar });
          void refresh();
          refreshComments();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') onError(new Error('Live updates are temporarily unavailable.'));
      });

    document.addEventListener('visibilitychange', onVisible);
    void refresh();
  };

  void start();

  return () => releaseLease(tripId);
}

/** Test-only: drop leases without waiting for dispose delay. */
export function __resetSupabaseTripRealtimeForTests() {
  for (const [tripId, lease] of leases) {
    if (lease.disposeTimer) clearTimeout(lease.disposeTimer);
    leases.delete(tripId);
    lease.stop();
  }
  tripChannels.clear();
}
