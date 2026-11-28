import { AppState, type AppStateStatus, DeviceEventEmitter } from 'react-native';
import type { RealtimeChannel } from '@supabase/supabase-js';

import { chatApi } from '@/lib/api/chat';
import { votingApi } from '@/lib/api/voting';
import { useCollabStore } from '@/lib/realtime/collabStore';
import { getSupabase } from '@/lib/supabase';
import type { PresenceUser } from '@/types/collab';
import type { User } from '@/types/user';

const tripChannels = new Map<string, RealtimeChannel>();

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

/**
 * Mobile parity with web `subscribeSupabaseTrip`.
 * Uses AppState instead of document.visibilitychange.
 */
export function subscribeTripRealtime(
  tripId: string,
  user: User,
  onError: (error: unknown) => void
) {
  const client = getSupabase();
  let disposed = false;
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
      const [messages, suggestions] = await Promise.all([
        chatApi.messages(tripId),
        votingApi.list(tripId),
      ]);
      if (!disposed) {
        const store = useCollabStore.getState();
        store.setMessages(messages.data);
        store.setSuggestions(suggestions.data);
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

  const channel = client.channel(`trip:${tripId}`, {
    config: { private: true, presence: { key: user.id } },
  });
  tripChannels.set(tripId, channel);

  channel
    .on('broadcast', { event: 'refresh' }, ({ payload }) => {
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
        channel.presenceState<PresenceUser>()
      ).flat();
      useCollabStore.getState().setOnlineUsers(
        presence.filter(
          (p, i) => presence.findIndex((o) => o.userId === p.userId) === i
        )
      );
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        void channel.track({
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
  const appSub = AppState.addEventListener('change', onAppState);
  void refresh();

  return () => {
    disposed = true;
    tripChannels.delete(tripId);
    appSub.remove();
    typingTimers.forEach(clearTimeout);
    void client.removeChannel(channel);
    useCollabStore.getState().setOnlineUsers([]);
    useCollabStore.getState().reset();
  };
}
