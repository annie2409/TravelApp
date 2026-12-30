import { refreshReminders } from '@/features/reminders/store';
import { useEffect } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { useAuthStore } from '@/features/auth/authStore';
import { useNotificationsStore } from '@/features/notifications/notificationsStore';
import { notificationsApi } from '@/lib/api/notifications';
import { getSupabase } from '@/lib/supabase';

/**
 * Subscribe to the private `user:{id}` refresh channel and keep the
 * notifications inbox in sync — mobile parity with web NotificationBell.
 */
export function useUserNotifications() {
  const userId = useAuthStore((s) => s.user?.id);
  const setNotifications = useNotificationsStore((s) => s.setNotifications);

  useEffect(() => {
    if (!userId) {
      setNotifications([]);
      return;
    }

    let request = 0;
    let disposed = false;

    const fetchNotifications = async () => {
      const current = ++request;
      try {
        const res = await notificationsApi.list();
        if (!disposed && current === request) {
          setNotifications(res.data);
        }
      } catch (err) {
        console.error('Error fetching notifications:', err);
      }
    };

    setNotifications([]);
    void fetchNotifications();

    const client = getSupabase();
    const channel = client
      .channel(`user:${userId}`, { config: { private: true } })
      .on('broadcast', { event: 'refresh' }, () => {
        void fetchNotifications();
        refreshReminders();
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') void fetchNotifications();
      });

    const onAppState = (state: AppStateStatus) => {
      if (state === 'active') void fetchNotifications();
    };
    const appSub = AppState.addEventListener('change', onAppState);

    return () => {
      disposed = true;
      request += 1;
      appSub.remove();
      void client.removeChannel(channel);
    };
  }, [setNotifications, userId]);
}
