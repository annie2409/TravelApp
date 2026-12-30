import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { useAuthStore } from '@/features/auth/authStore';
import { itineraryApi } from '@/lib/api/itinerary';
import { refreshReminders, setTrips, switchAccount, useReminders } from './store';

export function ReminderSync() {
  const id = useAuthStore(s => s.user?.id);
  const revision = useReminders(s => s.revision);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    void switchAccount(id);
    if (!id) return;
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') refreshReminders();
    });
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') refreshReminders();
    }, 5 * 60000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, [id]);

  useEffect(() => {
    if (!id || Platform.OS === 'web') return;
    let stopped = false;
    const timer = setTimeout(async () => {
      try {
        const trips = await itineraryApi.reminderTrips();
        if (!stopped) await setTrips(id, trips);
      } catch {
        if (!stopped) useReminders.setState({ error: 'Reconnect to refresh scheduled reminders.' });
      }
    }, 250);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [id, revision]);
  return null;
}
