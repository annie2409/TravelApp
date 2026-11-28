// src/hooks/useSocket.ts
'use client';
import { useEffect } from 'react';
import { usesSupabase } from '@/lib/supabase';
import { subscribeSupabaseTrip } from '@/lib/supabaseRealtime';
import { getSocket } from '@/lib/socket';
import { useTripStore } from '@/lib/stores/tripStore';
import { useAuthStore } from '@/lib/stores/authStore';

export function useTripSocket(tripId: string) {
  const store = useTripStore();
  const { token } = useAuthStore();

  useEffect(() => {
    if (!token) {
      console.log("[Socket Hook] No auth token found yet, skipping socket setup.");
      return;
    }

    if (usesSupabase()) {
      const user = useAuthStore.getState().user;
      if (!user) return;
      return subscribeSupabaseTrip(tripId, user, error => console.error('Live updates:', error));
    }

    console.log("[Socket Hook] Token hydrated, getting socket instance...");
    const socket = getSocket();

    const joinRoom = () => {
      console.log("[Socket Hook] Emitting 'trip:join' for tripId:", tripId);
      socket.emit('trip:join', tripId);
    };

    socket.on('connect', () => {
      console.log("[Socket Hook] 'connect' event fired, re-joining trip room...");
      joinRoom();
    });

    socket.on('disconnect', (reason) => {
      console.warn("[Socket Hook] 'disconnect' event fired. Reason:", reason);
    });

    socket.on('connect_error', (err) => {
      console.error("[Socket Hook] 'connect_error' event fired:", err.message);
    });

    socket.on('error', (err) => {
      console.error("[Socket Hook] Generic 'error' event fired:", err);
    });

    if (socket.connected) {
      console.log("[Socket Hook] Socket is already connected. Joining room directly...");
      joinRoom();
    } else {
      console.log("[Socket Hook] Socket is not connected. Calling socket.connect()...");
      socket.connect();
    }

    // Itinerary events
    socket.on('itinerary:added', store.addItem);
    socket.on('itinerary:updated', store.updateItem);
    socket.on('itinerary:deleted', ({ id }: { id: string }) => store.deleteItem(id));
    socket.on('itinerary:reordered', store.reorderItems);

    // Chat events
    socket.on('chat:message', (msg) => {
      console.log("[Socket Hook] Received 'chat:message' broadcast:", msg);
      store.addMessage(msg);
    });
    socket.on('chat:typing', ({ userId, name, isTyping }: any) => {
      store.setTyping(userId, name, isTyping);
    });

    // Voting events
    socket.on('voting:suggestion_added', store.addSuggestion);
    socket.on('voting:updated', store.updateSuggestion);
    socket.on('voting:deleted', ({ id }: { id: string }) => store.deleteSuggestion(id));

    // Presence events
    socket.on('presence:online', (users: any[]) => {
      console.log("[Socket Hook] Received online presence users:", users);
      store.setOnlineUsers(users);
    });
    socket.on('presence:joined', (user) => {
      console.log("[Socket Hook] User joined presence:", user);
      store.addOnlineUser(user);
    });
    socket.on('presence:left', ({ userId }: { userId: string }) => {
      console.log("[Socket Hook] User left presence:", userId);
      store.removeOnlineUser(userId);
    });

    // Notifications
    socket.on('notification:new', store.addNotification);

    return () => {
      console.log("[Socket Hook] Running cleanup, removing event listeners and leaving room...");
      socket.emit('trip:leave', tripId);
      socket.off('connect', joinRoom);
      socket.off('disconnect');
      socket.off('connect_error');
      socket.off('error');
      socket.off('itinerary:added');
      socket.off('itinerary:updated');
      socket.off('itinerary:deleted');
      socket.off('itinerary:reordered');
      socket.off('chat:message');
      socket.off('chat:typing');
      socket.off('voting:suggestion_added');
      socket.off('voting:updated');
      socket.off('voting:deleted');
      socket.off('presence:online');
      socket.off('presence:joined');
      socket.off('presence:left');
      socket.off('notification:new');
    };
  }, [tripId, token]);
}
