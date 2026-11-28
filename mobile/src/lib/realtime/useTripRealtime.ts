import { useEffect } from 'react';

import { useAuthStore } from '@/features/auth/authStore';
import { subscribeTripRealtime } from '@/lib/realtime/tripRealtime';

/** Mobile parity with web `useTripRealtime`. */
export function useTripRealtime(tripId: string) {
  const user = useAuthStore((s) => s.user);

  useEffect(() => {
    if (!user) return;
    return subscribeTripRealtime(tripId, user, (error) => {
      console.error('Live updates:', error);
    });
  }, [tripId, user]);
}

export function useTripRealtimeEnabled(tripId: string, enabled: boolean) {
  const user = useAuthStore((s) => s.user);

  useEffect(() => {
    if (!enabled || !user) return;
    return subscribeTripRealtime(tripId, user, (error) => {
      console.error('Live updates:', error);
    });
  }, [tripId, user, enabled]);
}
