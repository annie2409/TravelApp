'use client';
// src/components/ui/NotificationBell.tsx
import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { formatDistanceToNow } from 'date-fns';
import { notificationsApi } from '@/lib/api';
import { getSupabase } from '@/lib/supabase';
import { useAuthStore } from '@/lib/stores/authStore';
import type { Notification } from '@/types';
import { useTripStore } from '@/lib/stores/tripStore';

const typeIcons: Record<string, string> = {
  ACTIVITY_ADDED: '📍',
  ITINERARY_EDITED: '✏️',
  NEW_MESSAGE: '💬',
  MEMBER_JOINED: '👋',
  TRIP_EDITED: '🗺️',
  SUGGESTION_CHANGED: '💡',
  ACTIVITY_COMMENT: '💬',
  SUGGESTION_COMMENT: '💬',
  JOIN_REQUESTED: '🙋',
  JOIN_REQUEST_APPROVED: '🎉',
  JOIN_REQUEST_DECLINED: 'ℹ️',
};

export default function NotificationBell() {
  const router = useRouter();
  const userId = useAuthStore(state => state.user?.id);
  const { notifications, setNotifications, markRead, markAllRead } = useTripStore();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const unread = notifications.filter(n => !n.read).length;

  useEffect(() => {
    if (!userId) return;
    let request = 0;
    const fetchNotifications = async () => {
      const current = ++request;
      try {
        const res = await notificationsApi.list();
        if (current === request) setNotifications(res.data);
      } catch (err) {
        console.error('Error fetching notifications:', err);
      }
    };
    setNotifications([]);
    void fetchNotifications();
    const client = getSupabase();
    const channel = client.channel(`user:${userId}`, { config: { private: true } })
      .on('broadcast', { event: 'refresh' }, () => void fetchNotifications())
      .subscribe(status => { if (status === 'SUBSCRIBED') void fetchNotifications(); });
    window.addEventListener('focus', fetchNotifications);
    return () => {
      request++;
      window.removeEventListener('focus', fetchNotifications);
      void client.removeChannel(channel);
    };
  }, [setNotifications, userId]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleMarkAllRead = async () => {
    if (unread > 0) {
      try {
        await notificationsApi.readAll();
        markAllRead();
      } catch {}
    }
  };

  const handleNotificationClick = async (n: Notification) => {
    setOpen(false);

    if (!n.read) {
      try {
        await notificationsApi.read(n.id);
        markRead(n.id);
      } catch (err) {
        console.error('Failed to mark notification as read:', err);
      }
    }

    if (n.tripId) {
      if (n.type === 'JOIN_REQUESTED') {
        router.push(`/trip/${n.tripId}?invite=1`);
      } else if (n.type === 'NEW_MESSAGE') {
        router.push(`/trip/${n.tripId}?tab=chat`);
      } else if (n.type === 'ACTIVITY_ADDED' || n.type === 'ITINERARY_EDITED' || n.type === 'ACTIVITY_COMMENT') {
        router.push(`/trip/${n.tripId}?tab=itinerary`);
      } else if (n.type === 'SUGGESTION_CHANGED' || n.type === 'SUGGESTION_COMMENT') {
        router.push(`/trip/${n.tripId}?tab=voting`);
      } else {
        router.push(`/trip/${n.tripId}`);
      }
    } else {
      router.push('/dashboard');
    }
  };

  return (
    <div className="sm:relative" ref={ref}>
      <button
        aria-label="Notifications"
        aria-expanded={open}
        onClick={() => setOpen(v => !v)}
        className="relative w-11 h-11 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition-all shrink-0"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0"/>
        </svg>
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] text-[9px] font-bold rounded-full flex items-center justify-center animate-ping-once">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-4 sm:right-0 top-full mt-2 w-[min(20rem,calc(100vw-2rem))] card shadow-lg overflow-hidden z-50 animate-slide-up">
          <div className="px-4 min-h-12 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-[var(--text-primary)]">Notifications</span>
            {unread > 0 && (
              <button onClick={handleMarkAllRead} className="text-xs min-h-11 font-medium text-[var(--accent-text)] hover:underline">
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-[min(20rem,calc(100dvh-9rem))] overflow-y-auto overscroll-contain">
            {notifications.length === 0 ? (
              <div className="py-8 text-center text-sm text-[var(--text-muted)]">
                All caught up!
              </div>
            ) : (
              notifications.slice(0, 20).map(n => (
                <div
                  key={n.id}
                  onClick={() => handleNotificationClick(n)}
                  className={`flex items-start gap-3 px-4 py-3 border-b border-[var(--border-subtle)] last:border-0 hover:bg-[var(--surface-subtle)] cursor-pointer transition-colors ${
                    !n.read ? 'bg-[var(--accent-soft)]' : ''
                  }`}
                >
                  <span className="text-base flex-shrink-0 mt-0.5">
                    {typeIcons[n.type] || '🔔'}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-[var(--text-primary)] leading-snug [overflow-wrap:anywhere]">{n.message}</p>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                    </p>
                  </div>
                  {!n.read && (
                    <div className="w-2 h-2 rounded-full bg-[var(--accent-primary)] flex-shrink-0 mt-1.5" />
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
