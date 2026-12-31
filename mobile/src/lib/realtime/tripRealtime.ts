import { AppState, type AppStateStatus, DeviceEventEmitter } from 'react-native';
import type { RealtimeChannel } from '@supabase/supabase-js';

import { chatApi } from '@/lib/api/chat';
import { tripsApi } from '@/lib/api/trips';
import { votingApi } from '@/lib/api/voting';
import { useCollabStore } from '@/lib/realtime/collabStore';
import { getSupabase } from '@/lib/supabase';
import type { PresenceUser } from '@/types/collab';
import type { User } from '@/types/user';

const tripChannels = new Map<string, RealtimeChannel>();

/** Hold the live channel briefly so Strict Mode / fast remounts reclaim it. */
const DISPOSE_DELAY_MS = 75;

type TripLease = {
  refs: number;
  disposeTimer?: ReturnType<typeof setTimeout>;
  stop: () => void;
};

const leases = new Map<string, TripLease>();

export const TRIP_SETTINGS_CHANGED = 'trip-settings-changed';
export const TRIP_COMMENTS_CHANGED = 'trip-comments-changed';
export const TRIP_COMMENTS_READ = 'trip-comments-read';

export function emitTripCommentsChanged(tripId: string) {
  DeviceEventEmitter.emit(TRIP_COMMENTS_CHANGED, tripId);
  useCollabStore.getState().bumpCommentsRevision();
}

export function emitTripCommentsRead(tripId: string) {
  DeviceEventEmitter.emit(TRIP_COMMENTS_READ, tripId);
}

export function sendTyping(
  tripId: string,
  user: PresenceUser,
  isTyping: boolean
) {
  void tripChannels.get(tripId)?.send({
    type: 'broadcast',
    event: 'typing',
    payload: { ...user, isTyping },
  });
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
 * Mobile parity with web `subscribeSupabaseTrip`.
 * Uses AppState instead of document.visibilitychange.
 *
 * Supabase `client.channel(topic)` reuses an existing topic while
 * `removeChannel` is still in flight. Re-registering presence on that
 * joined channel throws. We refcount + defer teardown, and await removal
 * of any zombie topic before binding handlers.
 */
export function subscribeTripRealtime(
  tripId: string,
  user: User,
  onError: (error: unknown) => void
) {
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
  let appSub: { remove: () => void } | undefined;
  let refreshing = false;
  let pending = false;
  const typingTimers = new Map<string, ReturnType<typeof setTimeout>>();

  const refresh = async () => {
    if (disposed) return;
    if (refreshing) {
      pending = true;
      return;
    }
    refreshing = true;
    try {
      const [messages, suggestions, joinRequests] = await Promise.all([
        chatApi.messages(tripId),
        votingApi.list(tripId),
        tripsApi.listJoinRequests?.(tripId)?.catch(() => ({ data: [] })) ??
          Promise.resolve({ data: [] }),
      ]);
      if (!disposed) {
        const store = useCollabStore.getState();
        store.setMessages(messages.data);
        store.setSuggestions(suggestions.data);
        store.setJoinRequests?.(joinRequests.data);
      }
    } catch (error) {
      if (!disposed) onError(error);
    } finally {
      refreshing = false;
      if (pending) {
        pending = false;
        void refresh();
      }
    }
  };

  const topic = `realtime:trip:${tripId}`;

  const lease: TripLease = {
    refs: 1,
    stop: () => {
      disposed = true;
      tripChannels.delete(tripId);
      appSub?.remove();
      typingTimers.forEach(clearTimeout);
      if (channel) void client.removeChannel(channel);
      useCollabStore.getState().setOnlineUsers([]);
      useCollabStore.getState().reset();
    },
  };
  leases.set(tripId, lease);

  const start = async () => {
    // Clear any in-flight topic before binding presence (reuse would throw).
    for (;;) {
      if (disposed) return;
      const zombie = client
        .getChannels()
        .find((candidate) => candidate.topic === topic);
      if (!zombie) break;
      await client.removeChannel(zombie);
    }
    if (disposed) return;

    channel = client.channel(`trip:${tripId}`, {
      config: { private: true, presence: { key: user.id } },
    });
    tripChannels.set(tripId, channel);

    channel
      .on('broadcast', { event: 'refresh' }, ({ payload }) => {
        if (payload?.table === 'trips') DeviceEventEmitter.emit(TRIP_SETTINGS_CHANGED, tripId);
        if (payload?.table === 'trip_comments') emitTripCommentsChanged(tripId);
        else void refresh();
      })
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        if (
          typeof payload.userId !== 'string' ||
          typeof payload.name !== 'string' ||
          typeof payload.isTyping !== 'boolean'
        ) {
          return;
        }
        const store = useCollabStore.getState();
        store.setTyping(payload.userId, payload.name, payload.isTyping);
        clearTimeout(typingTimers.get(payload.userId));
        if (payload.isTyping) {
          typingTimers.set(
            payload.userId,
            setTimeout(
              () => store.setTyping(payload.userId, payload.name, false),
              3000
            )
          );
        }
      })
      .on('presence', { event: 'sync' }, () => {
        const presence = Object.values(
          channel!.presenceState<PresenceUser>()
        ).flat();
        useCollabStore.getState().setOnlineUsers(
          presence.filter(
            (p, i) => presence.findIndex((o) => o.userId === p.userId) === i
          )
        );
      })
      .subscribe((status) => {
        if (disposed) return;
        if (status === 'SUBSCRIBED') {
          void channel!.track({
            userId: user.id,
            name: user.name,
            avatar: user.avatar,
          });
          void refresh();
          emitTripCommentsChanged(tripId);
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          onError(new Error('Live updates are temporarily unavailable.'));
        }
      });

    const onAppState = (next: AppStateStatus) => {
      if (next === 'active') void refresh();
    };
    appSub = AppState.addEventListener('change', onAppState);
    void refresh();
  };

  void start();

  return () => releaseLease(tripId);
}

/** Test-only: drop leases without waiting for dispose delay. */
export function __resetTripRealtimeForTests() {
  for (const [tripId, lease] of leases) {
    if (lease.disposeTimer) clearTimeout(lease.disposeTimer);
    leases.delete(tripId);
    lease.stop();
  }
  tripChannels.clear();
}
