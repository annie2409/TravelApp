import { getSupabase } from './supabase';
import { supabaseItineraryApi, supabaseChatApi, supabaseVotingApi, supabaseNotificationsApi } from './supabaseApi';
import { useTripStore } from './stores/tripStore';
import type { PresenceUser, User } from '@/types';
import type { RealtimeChannel } from '@supabase/supabase-js';

const tripChannels = new Map<string, RealtimeChannel>();

export function sendSupabaseTyping(tripId: string, user: PresenceUser, isTyping: boolean) {
  void tripChannels.get(tripId)?.send({ type: 'broadcast', event: 'typing', payload: { ...user, isTyping } });
}

export function subscribeSupabaseTrip(tripId: string, user: User, onError: (error: unknown) => void) {
  const client = getSupabase();
  let disposed = false;
  let refreshing = false;
  let pending = false;
  const typingTimers = new Map<string, ReturnType<typeof setTimeout>>();
  const refresh = async () => {
    if (disposed) return;
    if (refreshing) { pending = true; return; }
    refreshing = true;
    try {
      const [items, messages, suggestions, notifications] = await Promise.all([
        supabaseItineraryApi.list(tripId), supabaseChatApi.messages(tripId),
        supabaseVotingApi.list(tripId), supabaseNotificationsApi.list(),
      ]);
      if (!disposed) {
        const store = useTripStore.getState();
        store.setItems(items.data); store.setMessages(messages.data);
        store.setSuggestions(suggestions.data); store.setNotifications(notifications.data);
      }
    } catch (error) { if (!disposed) onError(error); }
    finally {
      refreshing = false;
      if (pending) { pending = false; void refresh(); }
    }
  };
  const channel = client.channel(`trip:${tripId}`, { config: { private: true, presence: { key: user.id } } });
  tripChannels.set(tripId, channel);
  const refreshComments = () => window.dispatchEvent(new CustomEvent('trip-comments-changed', { detail: tripId }));
  channel.on('broadcast', { event: 'refresh' }, ({ payload }) => {
    if (payload?.table === 'trip_comments') refreshComments();
    else void refresh();
  })
    .on('broadcast', { event: 'typing' }, ({ payload }) => {
      if (typeof payload.userId !== 'string' || typeof payload.name !== 'string' || typeof payload.isTyping !== 'boolean') return;
      const store = useTripStore.getState();
      store.setTyping(payload.userId, payload.name, payload.isTyping);
      clearTimeout(typingTimers.get(payload.userId));
      if (payload.isTyping) typingTimers.set(payload.userId, setTimeout(() => store.setTyping(payload.userId, payload.name, false), 3000));
    })
    .on('presence', { event: 'sync' }, () => {
      const presence = Object.values(channel.presenceState<PresenceUser>()).flat();
      useTripStore.getState().setOnlineUsers(presence.filter((p, i) => presence.findIndex(other => other.userId === p.userId) === i));
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        void channel.track({ userId: user.id, name: user.name, avatar: user.avatar });
        void refresh();
        refreshComments();
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') onError(new Error('Live updates are temporarily unavailable.'));
    });
  // Reconcile after tab suspension or a missed event during reconnect.
  const onVisible = () => { if (document.visibilityState === 'visible') void refresh(); };
  document.addEventListener('visibilitychange', onVisible);
  void refresh();
  return () => {
    disposed = true;
    tripChannels.delete(tripId);
    document.removeEventListener('visibilitychange', onVisible);
    typingTimers.forEach(clearTimeout);
    void client.removeChannel(channel);
    useTripStore.getState().setOnlineUsers([]);
  };
}
